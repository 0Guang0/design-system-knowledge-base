import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';
import {
  VARS,
  useInteractedOnce,
  usePrefersReducedMotion,
  useThemeMode,
} from './shared';

const LOGICAL_W = 480;
const LOGICAL_H = 228;

interface RainDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  dispVx: number;
  dispVy: number;
  cleared: number;
}

interface Tracer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: { x: number; y: number }[];
  alive: boolean;
}

interface Tunnel {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  age: number;
  maxAge: number;
}

interface Palette {
  bgTop: string;
  bgBottom: string;
  wall: string;
  wallEdge: string;
  rain: string;
  rainFrozen: string;
  accent: string;
  good: string;
  bad: string;
  ink: string;
  muted: string;
}

function readPalette(el: HTMLElement | null, isDark: boolean): Palette {
  const cs = el ? getComputedStyle(el) : null;
  const pick = (name: string, fallback: string): string => {
    const val = cs?.getPropertyValue(name).trim();
    return val && val.length > 0 ? val : fallback;
  };
  return {
    bgTop: isDark ? '#0B0F17' : '#26323C',
    bgBottom: isDark ? '#151C26' : '#3C4B56',
    wall: isDark ? '#2B313A' : '#586068',
    wallEdge: isDark ? '#70829A' : '#949EA8',
    rain: isDark ? 'rgba(182, 214, 240, 0.62)' : 'rgba(220, 238, 248, 0.66)',
    rainFrozen: '#8EEBFF',
    accent: pick('--accent', '#C84B31'),
    good: pick('--status-good', '#1E7A46'),
    bad: pick('--status-bad', '#B92B27'),
    ink: pick('--ink-primary', '#141413'),
    muted: pick('--ink-muted', '#6E6C66'),
  };
}

function makeRain(): RainDrop[] {
  const drops: RainDrop[] = [];
  for (let i = 0; i < 96; i += 1) {
    drops.push({
      x: Math.random() * LOGICAL_W,
      y: Math.random() * LOGICAL_H,
      vx: -38 - Math.random() * 20,
      vy: 290 + Math.random() * 140,
      len: 10 + Math.random() * 10,
      dispVx: 0,
      dispVy: 0,
      cleared: 0,
    });
  }
  return drops;
}

const cardStyle: CSSProperties = {
  background: VARS.surface,
  border: `1px solid ${VARS.hairline}`,
  borderRadius: 12,
  padding: 14,
  color: VARS.ink,
  fontFamily: VARS.sans,
  boxSizing: 'border-box',
  width: '100%',
  overflowX: 'hidden',
};

export function TimeDilationViewmodelLab({
  focusAspect,
  onInteracted,
}: DemoProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeMode = useThemeMode();
  const isDark = themeMode === 'precision-dark';
  const reducedMotion = usePrefersReducedMotion();
  const markInteracted = useInteractedOnce(onInteracted);
  const paletteRef = useRef<Palette>(readPalette(null, isDark));

  const [dilated, setDilated] = useState(true);
  const [viewmodelLayerOn, setViewmodelLayerOn] = useState(true);
  const [bvhOn, setBvhOn] = useState(true);
  const [pushingWall, setPushingWall] = useState(true);
  const [wallDistPct, setWallDistPct] = useState(26);
  const [telemetry, setTelemetry] = useState({
    stepSpeed: 0,
    clipping: false,
    shotCount: 0,
  });

  const optsRef = useRef({
    dilated: true,
    viewmodelLayerOn: true,
    bvhOn: true,
    pushingWall: true,
    wallDistPct: 26,
    reducedMotion: false,
  });
  useEffect(() => {
    optsRef.current = {
      dilated,
      viewmodelLayerOn,
      bvhOn,
      pushingWall,
      wallDistPct,
      reducedMotion,
    };
  }, [dilated, viewmodelLayerOn, bvhOn, pushingWall, wallDistPct, reducedMotion]);

  useEffect(() => {
    paletteRef.current = readPalette(rootRef.current, isDark);
  }, [isDark]);

  const simRef = useRef({
    rain: makeRain(),
    tracers: [] as Tracer[],
    tunnels: [] as Tunnel[],
    muzzleFlash: 0,
    bobPhase: 0,
    recoil: 0,
    slideY: 0,
    telemetryTick: 0,
    shotCount: 0,
  });

  const fireTracer = useCallback(() => {
    markInteracted();
    const s = simRef.current;
    const muzzleX = 112;
    const muzzleY = 148;
    s.tracers.push({
      x: muzzleX,
      y: muzzleY,
      vx: 640,
      vy: -68,
      trail: [{ x: muzzleX, y: muzzleY }],
      alive: true,
    });
    s.muzzleFlash = 0.085;
    s.recoil = 1;
    s.shotCount += 1;
  }, [markInteracted]);

  const toggleDilation = useCallback(() => {
    markInteracted();
    setDilated((v) => !v);
  }, [markInteracted]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (
        target instanceof HTMLElement &&
        target.closest(
          'button, a, summary, [role="button"], [role="radio"], [role="tab"], [contenteditable]'
        ) !== null
      ) {
        return;
      }
      if (document.querySelectorAll('[aria-modal="true"]').length > 1) {
        return;
      }
      if (event.code === 'KeyQ') {
        event.preventDefault();
        toggleDilation();
      } else if (event.code === 'KeyF') {
        event.preventDefault();
        fireTracer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fireTracer, toggleDilation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number): void => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const opts = optsRef.current;
      const pal = paletteRef.current;
      const s = simRef.current;

      const playerDt = rawDt;
      const worldDt = opts.dilated ? rawDt * 0.02 : rawDt;

      // Steel wall x position controlled by slider (0% = right in front of gun barrel!)
      const wallX = 128 + (opts.wallDistPct / 100) * 282;
      const againstWall = opts.wallDistPct <= 36;
      const clipping = !opts.viewmodelLayerOn && wallX < 188;

      // Player displacement-coupled step speed
      const actualSpeed =
        opts.pushingWall && (!againstWall || opts.bvhOn)
          ? againstWall && opts.bvhOn
            ? 0
            : 4.2
          : 0;
      const bobActive =
        opts.pushingWall && (!againstWall || !opts.bvhOn) && !opts.reducedMotion;
      if (bobActive) {
        s.bobPhase += playerDt * 11.5;
      }
      if (opts.pushingWall && againstWall && opts.bvhOn) {
        s.slideY = (s.slideY + playerDt * 42) % 34;
      }

      if (s.muzzleFlash > 0) s.muzzleFlash = Math.max(0, s.muzzleFlash - playerDt);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - playerDt * 8.5);

      // Update raindrops using worldDt (2% frozen speed during Time Dilation!)
      for (const d of s.rain) {
        d.x += d.vx * worldDt + d.dispVx * playerDt;
        d.y += d.vy * worldDt + d.dispVy * playerDt;
        const damp = Math.exp(-playerDt * 4.5);
        d.dispVx *= damp;
        d.dispVy *= damp;
        if (d.cleared > 0) d.cleared = Math.max(0, d.cleared - playerDt * 0.55);

        if (d.y > LOGICAL_H + 14) {
          d.y = -12;
          d.x = Math.random() * (LOGICAL_W + 40);
          d.cleared = 0;
        }
        if (d.x < -18) {
          d.x = LOGICAL_W + 14;
        }
      }

      // Update player tracers at full playerDt (1.00x)
      const nextTracers: Tracer[] = [];
      for (const t of s.tracers) {
        const prevX = t.x;
        const prevY = t.y;
        t.x += t.vx * playerDt;
        t.y += t.vy * playerDt;
        t.trail.push({ x: t.x, y: t.y });
        if (t.trail.length > 10) t.trail.shift();

        // Carve a cleared rain tunnel and repel droplets radially!
        s.tunnels.push({
          x0: prevX,
          y0: prevY,
          x1: t.x,
          y1: t.y,
          age: 0,
          maxAge: opts.dilated ? 1.85 : 0.35,
        });

        for (const d of s.rain) {
          const dx = d.x - t.x;
          const dy = d.y - t.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 28 && dist > 0.1) {
            const push = (1 - dist / 28) * 160;
            d.dispVx += (dx / dist) * push;
            d.dispVy += (dy / dist) * push;
            d.cleared = 1;
          }
        }

        if (t.x >= wallX - 2) {
          t.alive = false;
        } else if (t.x < LOGICAL_W + 20 && t.y > -20) {
          nextTracers.push(t);
        }
      }
      s.tracers = nextTracers;

      const nextTunnels: Tunnel[] = [];
      for (const tun of s.tunnels) {
        tun.age += playerDt;
        if (tun.age < tun.maxAge) nextTunnels.push(tun);
      }
      s.tunnels = nextTunnels;

      // Throttle React telemetry update to ~10 Hz
      s.telemetryTick += playerDt;
      if (s.telemetryTick > 0.1) {
        s.telemetryTick = 0;
        setTelemetry({
          stepSpeed: Number(actualSpeed.toFixed(2)),
          clipping,
          shotCount: s.shotCount,
        });
      }

      // Render frame
      ctx.save();
      ctx.scale(dpr, dpr);

      const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      bg.addColorStop(0, pal.bgTop);
      bg.addColorStop(1, pal.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle horizon alley grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < LOGICAL_W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.lineTo(LOGICAL_W, 178);
      ctx.stroke();

      // Cleared tracer tunnels inside rain curtain
      for (const tun of s.tunnels) {
        const life = 1 - tun.age / tun.maxAge;
        ctx.strokeStyle = `rgba(142, 235, 255, ${life * 0.28})`;
        ctx.lineWidth = opts.dilated ? 18 : 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tun.x0, tun.y0);
        ctx.lineTo(tun.x1, tun.y1);
        ctx.stroke();
      }

      // Rain curtain (suspended glowing beads when dilated!)
      ctx.lineCap = 'round';
      for (const d of s.rain) {
        if (d.x > wallX) continue;
        if (opts.dilated) {
          ctx.strokeStyle = d.cleared > 0.2 ? '#FFFFFF' : pal.rainFrozen;
          ctx.lineWidth = d.cleared > 0.2 ? 2.2 : 1.7;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + 1.2, d.y - 5.2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = pal.rain;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + 2.4, d.y - d.len);
          ctx.stroke();
        }
      }

      // Active tracer rounds
      for (const t of s.tracers) {
        const first = t.trail[0];
        if (first && t.trail.length > 1) {
          ctx.strokeStyle = '#FFD166';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y);
          for (let i = 1; i < t.trail.length; i += 1) {
            const pt = t.trail[i];
            if (pt) ctx.lineTo(pt.x, pt.y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Helper to draw first-person gun viewmodel
      const bobY = bobActive ? Math.sin(s.bobPhase) * (opts.bvhOn ? 3.5 : 7.5) : 0;
      const bobX = bobActive ? Math.cos(s.bobPhase * 0.5) * 2.4 : 0;
      const recoilX = opts.reducedMotion ? 0 : -s.recoil * 9;

      const drawViewmodel = (): void => {
        ctx.save();
        ctx.translate(bobX + recoilX, bobY);

        // Muzzle flash
        if (s.muzzleFlash > 0) {
          ctx.fillStyle = 'rgba(255, 224, 130, 0.92)';
          ctx.beginPath();
          ctx.ellipse(194, 139, 14, 7, -0.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gun body silhouette extending to x=188
        ctx.fillStyle = '#1E2329';
        ctx.strokeStyle = opts.viewmodelLayerOn && againstWall ? '#8EEBFF' : '#8A94A0';
        ctx.lineWidth = opts.viewmodelLayerOn && againstWall ? 2 : 1.2;

        ctx.beginPath();
        ctx.moveTo(42, 228);
        ctx.lineTo(54, 162);
        ctx.lineTo(116, 148);
        ctx.lineTo(188, 134);
        ctx.lineTo(188, 148);
        ctx.lineTo(132, 166);
        ctx.lineTo(118, 228);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tactical rail accent
        ctx.fillStyle = pal.accent;
        ctx.fillRect(102, 146, 22, 4);
        ctx.restore();
      };

      const drawSteelWall = (): void => {
        ctx.fillStyle = pal.wall;
        ctx.fillRect(wallX, 0, LOGICAL_W - wallX, LOGICAL_H);
        ctx.fillStyle = pal.wallEdge;
        ctx.fillRect(wallX, 0, 4, LOGICAL_H);

        // Hazard diagonal band on wall
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (let y = 12; y < LOGICAL_H; y += 26) {
          ctx.fillRect(wallX + 10, y, 22, 6);
        }

        ctx.fillStyle = '#E6ECF2';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('STEEL', wallX + 10, 26);
        ctx.fillText('WALL', wallX + 10, 42);
      };

      // Rendering order simulates depth-buffer behavior!
      if (opts.viewmodelLayerOn) {
        // World first, then clearDepth() viewmodel pass always drawn cleanly on top
        drawSteelWall();
        drawViewmodel();
      } else {
        // Same depth buffer: steel wall slices through the gun barrel when close
        drawViewmodel();
        drawSteelWall();
        if (clipping) {
          ctx.strokeStyle = '#FF5C5C';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(wallX, 126);
          ctx.lineTo(wallX, 168);
          ctx.stroke();
        }
      }

      // Compact BVH Capsule indicator on top-right of alley
      const capX = 56;
      const capY = 58;
      ctx.fillStyle = 'rgba(12, 15, 20, 0.72)';
      ctx.fillRect(12, 10, 148, 72);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.strokeRect(12, 10, 148, 72);
      ctx.fillStyle = '#E6ECF2';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        opts.dilated ? 'WORLD 2%' : 'WORLD 100%',
        20,
        28
      );
      // Mini capsule + wall slide vector
      ctx.strokeStyle = againstWall
        ? opts.bvhOn
          ? '#4ADE80'
          : '#FF6B6B'
        : '#8EEBFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(capX, capY, 12, 0, Math.PI * 2);
      ctx.stroke();
      // Wall line in minimap
      const miniWallX = 72 + (opts.wallDistPct / 100) * 68;
      ctx.strokeStyle = '#949EA8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(miniWallX, 38);
      ctx.lineTo(miniWallX, 74);
      ctx.stroke();
      if (opts.pushingWall && againstWall) {
        if (opts.bvhOn) {
          // Smooth tangent slide arrow
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(capX + 12, capY - 12);
          ctx.lineTo(capX + 12, capY + 14);
          ctx.stroke();
          ctx.font = '12px monospace';
          ctx.fillStyle = '#4ADE80';
          ctx.fillText('SLIDE', 86, 62);
        } else {
          ctx.font = '12px monospace';
          ctx.fillStyle = '#FF6B6B';
          ctx.fillText('BOB=ON!', 80, 62);
        }
      } else {
        ctx.font = '12px monospace';
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText(opts.pushingWall ? 'WALK' : 'IDLE', 92, 62);
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const againstWall = wallDistPct <= 36;
  const diag = (() => {
    if (telemetry.clipping) {
      return {
        tone: 'bad' as const,
        text: '穿模告警：未开启 clearDepth() 独立视图层，枪管被钢墙硬截断！',
      };
    }
    if (pushingWall && againstWall && !bvhOn) {
      return {
        tone: 'bad' as const,
        text: '反面教材：顶墙真实位移 = 0，但未耦合物理步幅，镜头仍在原地踏步晃动！',
      };
    }
    if (dilated) {
      return {
        tone: 'good' as const,
        text: '分层时间已激活：暴雨冻结于 2%（worldDt = 0.02x），快按“发射示踪弹 (F)”射穿悬停雨幕！',
      };
    }
    return {
      tone: 'neutral' as const,
      text: '常速运行中：点击“静止风暴 (Q)”体验环境与主角双时钟解耦。',
    };
  })();

  const diagColor =
    diag.tone === 'bad'
      ? VARS.bad
      : diag.tone === 'good'
        ? VARS.good
        : VARS.ink2;

  const highlightViewmodel = focusAspect === 'viewmodel';
  const highlightBvh = focusAspect === 'bvh' || focusAspect === 'bodycam';

  return (
    <div ref={rootRef} style={cardStyle}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 6,
          marginBottom: 10,
        }}
      >
        <MetricBox
          label="worldDt"
          value={dilated ? '0.02x (冻结)' : '1.00x'}
          tone={dilated ? 'good' : 'neutral'}
        />
        <MetricBox label="playerDt" value="1.00x (满速)" tone="good" />
        <MetricBox
          label="clipStatus"
          value={telemetry.clipping ? 'CLIPPED!' : viewmodelLayerOn ? 'CLEAR_DEPTH' : 'SAFE'}
          tone={telemetry.clipping ? 'bad' : 'good'}
        />
        <MetricBox
          label="stepDist"
          value={`${telemetry.stepSpeed.toFixed(2)} m/s`}
          tone={pushingWall && againstWall && !bvhOn ? 'bad' : 'neutral'}
        />
      </div>

      <div
        style={{
          borderRadius: 10,
          overflow: 'hidden',
          border: `1px solid ${VARS.hairline}`,
          marginBottom: 10,
          background: '#0E121A',
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: 'auto',
            aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`,
            display: 'block',
          }}
          aria-label="分层时间尺度、独立枪模层与 BVH 碰撞实时演示画布"
        />
      </div>

      <div
        style={{
          padding: '9px 11px',
          borderRadius: 8,
          marginBottom: 10,
          background: VARS.subtle,
          border: `1px solid ${diag.tone === 'neutral' ? VARS.hairline : diagColor}`,
          color: diagColor,
          fontSize: 13,
          fontWeight: 600,
          lineHeight: 1.45,
        }}
      >
        {diag.text}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={toggleDilation}
          aria-pressed={dilated}
          style={{
            minHeight: 44,
            flex: '1 1 0',
            minWidth: 0,
            padding: '0 8px',
            borderRadius: 8,
            border: `1px solid ${dilated ? VARS.good : VARS.strong}`,
            background: dilated ? VARS.good : VARS.surface,
            color: dilated ? '#FFFFFF' : VARS.ink,
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {dilated ? '静止风暴 ON (Q)' : '静止风暴 OFF (Q)'}
        </button>
        <button
          type="button"
          onClick={fireTracer}
          style={{
            minHeight: 44,
            flex: '1 1 0',
            minWidth: 0,
            padding: '0 8px',
            borderRadius: 8,
            border: 'none',
            background: VARS.accent,
            color: VARS.accentContrast,
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          发射示踪弹 (F){telemetry.shotCount > 0 ? ` · ${telemetry.shotCount}` : ''}
        </button>
      </div>

      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          fontSize: 13,
          color: VARS.ink2,
          marginBottom: 8,
        }}
      >
        <span
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>贴近钢墙距离（0% 贴脸 ↔ 100% 开阔）</span>
          <strong
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              color: againstWall ? VARS.accent : VARS.ink,
              flexShrink: 0,
            }}
          >
            {wallDistPct}%
          </strong>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={wallDistPct}
          onChange={(e) => {
            markInteracted();
            setWallDistPct(Number(e.target.value));
          }}
          style={{
            width: '100%',
            minHeight: 44,
            accentColor: VARS.accent,
            cursor: 'pointer',
          }}
        />
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
        <SimpleToggle
          label="独立视图层 clearDepth() (Viewmodel Layer)"
          active={viewmodelLayerOn}
          onText="ON · 零穿模"
          offText="OFF · 被墙截断"
          highlighted={highlightViewmodel}
          onClick={() => {
            markInteracted();
            setViewmodelLayerOn((v) => !v);
          }}
        />
        <SimpleToggle
          label="BVH 胶囊体贴墙滑行 + 位移耦合步幅"
          active={bvhOn}
          onText="ON · 切向滑行"
          offText="OFF · 原地踏步"
          highlighted={highlightBvh}
          onClick={() => {
            markInteracted();
            setBvhOn((v) => !v);
          }}
        />
        <SimpleToggle
          label="顶墙推进测试（模拟持续按住前进）"
          active={pushingWall}
          onText="推进中"
          offText="已停步"
          highlighted={false}
          onClick={() => {
            markInteracted();
            setPushingWall((v) => !v);
          }}
        />
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'neutral';
}) {
  const color =
    tone === 'good' ? VARS.good : tone === 'bad' ? VARS.bad : VARS.ink;
  return (
    <div
      style={{
        background: VARS.subtle,
        border: `1px solid ${VARS.hairline}`,
        borderRadius: 8,
        padding: '6px 9px',
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 12, color: VARS.muted, lineHeight: 1.2 }}>
        {label}
      </div>
      <div
        style={{
          fontFamily: VARS.mono,
          fontSize: 12,
          fontWeight: 700,
          color,
          marginTop: 2,
          lineHeight: 1.2,
        }}
      >
        {value}
      </div>
    </div>
  );
}

function SimpleToggle({
  label,
  active,
  onText,
  offText,
  highlighted,
  onClick,
}: {
  label: string;
  active: boolean;
  onText: string;
  offText: string;
  highlighted: boolean;
  onClick: () => void;
}) {
  const statusColor = active ? VARS.good : VARS.bad;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        minHeight: 44,
        width: '100%',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 600,
        cursor: 'pointer',
        textAlign: 'left',
        border: highlighted
          ? `2px solid ${VARS.accent}`
          : `1px solid ${statusColor}`,
        background: VARS.subtle,
        color: VARS.ink,
        boxSizing: 'border-box',
      }}
    >
      <span style={{ minWidth: 0 }}>
        {highlighted ? '★ ' : ''}
        {label}
      </span>
      <span
        style={{
          fontSize: 12,
          fontFamily: VARS.mono,
          color: statusColor,
          flexShrink: 0,
        }}
      >
        {active ? onText : offText}
      </span>
    </button>
  );
}
