import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface Palette {
  bg: string;
  surface: string;
  platform: string;
  platformTop: string;
  runner: string;
  accent: string;
  good: string;
  bad: string;
  muted: string;
}

interface Diagnostic {
  text: string;
  tone: 'neutral' | 'good' | 'bad';
}

const LOGICAL_W = 480;
const LOGICAL_H = 150;
const GROUND_Y = 114;
const LEFT_EDGE = 212;
const RIGHT_START = 296;
const RUNNER_W = 18;
const RUNNER_H = 26;
const RUN_SPEED = 148;
const GRAVITY = 1080;
const JUMP_VY = -390;
const COYOTE_WINDOW_S = 0.1;
const BUFFER_WINDOW_S = 0.12;

function readPalette(el: HTMLElement | null): Palette {
  const cs = el ? getComputedStyle(el) : null;
  const pick = (name: string, fallback: string): string => {
    const val = cs?.getPropertyValue(name).trim();
    return val && val.length > 0 ? val : fallback;
  };
  return {
    bg: pick('--bg-page', '#F7F5F0'),
    surface: pick('--bg-subtle', '#EFECE4'),
    platform: pick('--ink-secondary', '#4A4945'),
    platformTop: pick('--ink-primary', '#141413'),
    runner: pick('--ink-primary', '#141413'),
    accent: pick('--accent', '#C84B31'),
    good: pick('--status-good', '#1E7A46'),
    bad: pick('--status-bad', '#B92B27'),
    muted: pick('--ink-muted', '#6E6C66'),
  };
}

function isOnPlatform(centerX: number): boolean {
  return centerX <= LEFT_EDGE + 4 || centerX >= RIGHT_START - 4;
}

const cardStyle: CSSProperties = {
  background: 'var(--bg-surface, #FFFFFF)',
  border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
  borderRadius: 12,
  padding: 14,
  color: 'var(--ink-primary, #141413)',
  fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)',
  boxSizing: 'border-box',
  width: '100%',
  overflowX: 'hidden',
};

export function CoyoteTimeLab({ focusAspect, onInteracted }: DemoProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interactedRef = useRef(false);
  const paletteRef = useRef<Palette>(readPalette(null));

  const [coyoteOn, setCoyoteOn] = useState(true);
  const [bufferOn, setBufferOn] = useState(true);
  const [juiceOn, setJuiceOn] = useState(true);
  const [diag, setDiag] = useState<Diagnostic>({
    text: '在崖边或落地前按 Space / 点击“跳跃”，实时测宽限毫秒数',
    tone: 'neutral',
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const optsRef = useRef({ coyoteOn: true, bufferOn: true, juiceOn: true, reducedMotion: false });
  useEffect(() => {
    optsRef.current = { coyoteOn, bufferOn, juiceOn, reducedMotion };
  }, [coyoteOn, bufferOn, juiceOn, reducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent): void => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    paletteRef.current = readPalette(rootRef.current);
    const observer = new MutationObserver(() => {
      paletteRef.current = readPalette(rootRef.current);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const markInteracted = useCallback(() => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  }, [onInteracted]);

  const gameRef = useRef({
    x: 28,
    y: GROUND_Y,
    vy: 0,
    grounded: true,
    wasGrounded: true,
    coyoteTimer: 0,
    timeOffLedge: 0,
    bufferTimer: 0,
    bufferedPressAge: 0,
    lastMissedAirPressMs: -1,
    fell: false,
    respawnTimer: 0,
    scaleX: 1,
    scaleY: 1,
    shake: 0,
    dustTick: 0,
    particles: [] as Particle[],
    badge: '' as string,
    badgeTimer: 0,
    badgeTone: 'neutral' as 'neutral' | 'good' | 'bad',
  });

  const spawnDust = useCallback((x: number, y: number, count: number) => {
    if (!optsRef.current.juiceOn) return;
    const list = gameRef.current.particles;
    for (let i = 0; i < count; i += 1) {
      list.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y - 2,
        vx: (Math.random() - 0.7) * 56,
        vy: -18 - Math.random() * 44,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.18,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  }, []);

  const setBanner = useCallback((text: string, tone: 'neutral' | 'good' | 'bad', badge: string) => {
    setDiag({ text, tone });
    gameRef.current.badge = badge;
    gameRef.current.badgeTone = tone;
    gameRef.current.badgeTimer = 0.85;
  }, []);

  const resetRun = useCallback(() => {
    const g = gameRef.current;
    g.x = 24;
    g.y = GROUND_Y;
    g.vy = 0;
    g.grounded = true;
    g.wasGrounded = true;
    g.coyoteTimer = 0;
    g.timeOffLedge = 0;
    g.bufferTimer = 0;
    g.bufferedPressAge = 0;
    g.lastMissedAirPressMs = -1;
    g.fell = false;
    g.respawnTimer = 0;
    g.scaleX = 1;
    g.scaleY = 1;
    g.shake = 0;
  }, []);

  const triggerJump = useCallback(() => {
    markInteracted();
    const g = gameRef.current;
    const opts = optsRef.current;

    if (g.fell) {
      resetRun();
      return;
    }

    if (g.grounded) {
      g.vy = JUMP_VY;
      g.grounded = false;
      g.coyoteTimer = 0;
      g.scaleX = opts.juiceOn ? 0.76 : 1;
      g.scaleY = opts.juiceOn ? 1.28 : 1;
      spawnDust(g.x, GROUND_Y, 6);
      setBanner('贴地起跳 · 干脆离地', 'neutral', 'JUMP');
      return;
    }

    // Just walked off the cliff ledge (not jumped yet)
    if (g.vy >= 0 && g.timeOffLedge > 0 && g.timeOffLedge <= 0.24) {
      const ms = Math.round(g.timeOffLedge * 1000);
      if (opts.coyoteOn && g.timeOffLedge <= COYOTE_WINDOW_S) {
        g.vy = JUMP_VY;
        g.coyoteTimer = 0;
        g.timeOffLedge = 0;
        g.scaleX = opts.juiceOn ? 0.76 : 1;
        g.scaleY = opts.juiceOn ? 1.28 : 1;
        spawnDust(g.x, g.y, 8);
        setBanner(`离崖后 ${ms}ms 起跳 → 土狼时间救回！不冤死`, 'good', `COYOTE ${ms}ms`);
      } else {
        setBanner(
          opts.coyoteOn
            ? `离崖后 ${ms}ms 起跳 → 超过 120ms 宽限，坠崖`
            : `离崖后 ${ms}ms 起跳 → 没开土狼时间，直接坠崖冤死`,
          'bad',
          `MISS ${ms}ms`,
        );
      }
      return;
    }

    // Airborne near landing -> test Input Buffer
    if (opts.bufferOn) {
      g.bufferTimer = BUFFER_WINDOW_S;
      g.bufferedPressAge = 0;
      setBanner('空中提前按下跳跃 → 已存入 120ms 预输入缓冲', 'neutral', 'BUFFERING');
    } else {
      g.lastMissedAirPressMs = 0;
      setBanner('空中提前按键 → 没开预输入，吞键未响应', 'bad', 'DROPPED');
    }
  }, [markInteracted, resetRun, setBanner, spawnDust]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== 'Space' || event.repeat) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      event.preventDefault();
      triggerJump();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerJump]);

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
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const g = gameRef.current;
      const opts = optsRef.current;
      const pal = paletteRef.current;

      if (g.badgeTimer > 0) g.badgeTimer = Math.max(0, g.badgeTimer - dt);
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 18);

      if (g.fell) {
        g.respawnTimer -= dt;
        g.y += g.vy * dt;
        g.vy += GRAVITY * dt;
        if (g.respawnTimer <= 0) {
          resetRun();
        }
      } else {
        g.x += RUN_SPEED * dt;
        if (g.x > LOGICAL_W + 18) {
          g.x = 12;
        }

        const overSolid = isOnPlatform(g.x);
        if (g.grounded) {
          if (overSolid) {
            g.y = GROUND_Y;
            g.vy = 0;
            g.coyoteTimer = COYOTE_WINDOW_S;
            g.timeOffLedge = 0;
            g.dustTick += dt;
            if (g.dustTick > 0.14) {
              g.dustTick = 0;
              spawnDust(g.x - 6, GROUND_Y, 1);
            }
          } else {
            g.grounded = false;
            g.timeOffLedge = 0.001;
          }
        }

        if (!g.grounded) {
          if (g.timeOffLedge > 0) g.timeOffLedge += dt;
          if (g.coyoteTimer > 0) g.coyoteTimer = Math.max(0, g.coyoteTimer - dt);
          if (g.bufferTimer > 0) {
            g.bufferTimer = Math.max(0, g.bufferTimer - dt);
            g.bufferedPressAge += dt;
          }
          if (g.lastMissedAirPressMs >= 0) {
            g.lastMissedAirPressMs += dt * 1000;
            if (g.lastMissedAirPressMs > 260) g.lastMissedAirPressMs = -1;
          }

          const prevY = g.y;
          g.vy += GRAVITY * dt;
          g.y += g.vy * dt;

          if (overSolid && g.vy >= 0 && prevY <= GROUND_Y + 6 && g.y >= GROUND_Y) {
            g.y = GROUND_Y;
            g.vy = 0;
            g.grounded = true;
            g.timeOffLedge = 0;
            g.scaleX = opts.juiceOn ? 1.32 : 1;
            g.scaleY = opts.juiceOn ? 0.72 : 1;
            if (opts.juiceOn && !opts.reducedMotion) {
              g.shake = 2.6;
            }
            spawnDust(g.x, GROUND_Y, 7);

            if (opts.bufferOn && g.bufferTimer > 0) {
              const leadMs = Math.round(Math.min(120, g.bufferedPressAge * 1000));
              g.bufferTimer = 0;
              g.vy = JUMP_VY;
              g.grounded = false;
              g.scaleX = opts.juiceOn ? 0.76 : 1;
              g.scaleY = opts.juiceOn ? 1.28 : 1;
              setBanner(`落地前 ${leadMs}ms 预输入 → 缓冲命中！落地瞬间丝滑弹起`, 'good', `BUFFER ${leadMs}ms`);
            } else if (g.lastMissedAirPressMs >= 0 && g.lastMissedAirPressMs <= 160) {
              const missMs = Math.round(g.lastMissedAirPressMs);
              g.lastMissedAirPressMs = -1;
              setBanner(`落地前 ${missMs}ms 按键 → 没开预输入，吞键没跳`, 'bad', 'DROPPED');
            }
          } else if (g.y > LOGICAL_H + 12) {
            g.fell = true;
            g.respawnTimer = 0.55;
            if (opts.juiceOn && !opts.reducedMotion) {
              g.shake = 4.2;
            }
            setBanner('坠崖！重跑再试一次（试试离崖瞬间起跳）', 'bad', 'FALL');
          }
        }
      }

      // Spring squash/stretch back to 1,1
      const recover = Math.min(1, dt * 14);
      g.scaleX += (1 - g.scaleX) * recover;
      g.scaleY += (1 - g.scaleY) * recover;

      // Update dust particles
      const alive: Particle[] = [];
      for (const p of g.particles) {
        const nextLife = p.life + dt;
        if (nextLife < p.maxLife) {
          p.life = nextLife;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 120 * dt;
          alive.push(p);
        }
      }
      g.particles = alive;

      // Render
      ctx.save();
      ctx.scale(dpr, dpr);
      const sx = opts.juiceOn && !opts.reducedMotion && g.shake > 0 ? (Math.random() - 0.5) * g.shake * 2 : 0;
      const sy = opts.juiceOn && !opts.reducedMotion && g.shake > 0 ? (Math.random() - 0.5) * g.shake * 2 : 0;
      ctx.translate(sx, sy);

      ctx.fillStyle = pal.bg;
      ctx.fillRect(-6, -6, LOGICAL_W + 12, LOGICAL_H + 12);

      // Subtle horizon lines
      ctx.strokeStyle = pal.surface;
      ctx.lineWidth = 1;
      for (let y = 30; y < GROUND_Y; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_W, y);
        ctx.stroke();
      }

      // Coyote grace zone visualization
      if (opts.coyoteOn) {
        const graceW = RUN_SPEED * COYOTE_WINDOW_S;
        ctx.fillStyle = 'rgba(200, 75, 49, 0.18)';
        ctx.fillRect(LEFT_EDGE, GROUND_Y, graceW, 6);
        ctx.strokeStyle = pal.accent;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(LEFT_EDGE + graceW, GROUND_Y - 14);
        ctx.lineTo(LEFT_EDGE + graceW, GROUND_Y + 12);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Platforms
      ctx.fillStyle = pal.platform;
      ctx.fillRect(0, GROUND_Y, LEFT_EDGE, LOGICAL_H - GROUND_Y);
      ctx.fillRect(RIGHT_START, GROUND_Y, LOGICAL_W - RIGHT_START, LOGICAL_H - GROUND_Y);
      ctx.fillStyle = pal.platformTop;
      ctx.fillRect(0, GROUND_Y, LEFT_EDGE, 4);
      ctx.fillRect(RIGHT_START, GROUND_Y, LOGICAL_W - RIGHT_START, 4);

      // Labels inside canvas
      ctx.fillStyle = pal.muted;
      ctx.font = '10px monospace';
      ctx.fillText('CLIFF GAP 84px', LEFT_EDGE + 4, LOGICAL_H - 12);

      // Dust particles
      for (const p of g.particles) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha * 0.7;
        ctx.fillStyle = pal.muted;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Runner (anchored at feet)
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.scale(g.scaleX, g.scaleY);
      ctx.fillStyle = g.bufferTimer > 0 && opts.bufferOn ? pal.good : pal.runner;
      ctx.fillRect(-RUNNER_W / 2, -RUNNER_H, RUNNER_W, RUNNER_H);
      // Visor / direction dot
      ctx.fillStyle = pal.accent;
      ctx.fillRect(2, -RUNNER_H + 6, 5, 5);
      ctx.restore();

      // Overhead diagnostic chip
      if (g.badgeTimer > 0 && g.badge.length > 0) {
        ctx.fillStyle = g.badgeTone === 'good' ? pal.good : g.badgeTone === 'bad' ? pal.bad : pal.accent;
        ctx.font = 'bold 10px monospace';
        const tw = ctx.measureText(g.badge).width;
        const bx = Math.max(8, Math.min(LOGICAL_W - tw - 12, g.x - tw / 2));
        const by = Math.max(18, g.y - RUNNER_H - 10);
        ctx.fillText(g.badge, bx, by);
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [resetRun, setBanner, spawnDust]);

  const highlightJuice = focusAspect === 'juice';
  const diagColor =
    diag.tone === 'good'
      ? 'var(--status-good, #1E7A46)'
      : diag.tone === 'bad'
        ? 'var(--status-bad, #B92B27)'
        : 'var(--ink-secondary, #4A4945)';

  return (
    <div ref={rootRef} style={cardStyle}>
      <div
        style={{
          borderRadius: 10,
          overflow: 'hidden',
          border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
          background: 'var(--bg-page, #F7F5F0)',
          marginBottom: 10,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: '100%', maxWidth: 480, height: 150, display: 'block', margin: '0 auto' }}
          aria-label="土狼时间与预输入跳跃演示画布"
        />
      </div>

      <div
        style={{
          padding: '8px 10px',
          borderRadius: 8,
          marginBottom: 10,
          background: 'var(--bg-subtle, #EFECE4)',
          border: `1px solid ${diag.tone === 'neutral' ? 'var(--border-hairline, rgba(20, 20, 19, 0.12))' : diagColor}`,
          color: diagColor,
          fontSize: 12,
          fontWeight: 600,
          minHeight: 34,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {diag.text}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={triggerJump}
          style={{
            minHeight: 44,
            flex: 1,
            borderRadius: 8,
            border: 'none',
            background: 'var(--accent, #C84B31)',
            color: 'var(--accent-contrast, #FFFFFF)',
            fontSize: 14,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          跳跃 (Space)
        </button>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            resetRun();
          }}
          style={{
            minHeight: 44,
            padding: '0 14px',
            borderRadius: 8,
            border: '1px solid var(--border-strong, rgba(20, 20, 19, 0.24))',
            background: 'var(--bg-surface, #FFFFFF)',
            color: 'var(--ink-primary, #141413)',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          重跑
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
        <ToggleRow
          label="土狼时间 Coyote Time (100ms)"
          active={coyoteOn}
          onClick={() => {
            markInteracted();
            setCoyoteOn((v) => !v);
          }}
        />
        <ToggleRow
          label="跳跃预输入 Input Buffer (120ms)"
          active={bufferOn}
          onClick={() => {
            markInteracted();
            setBufferOn((v) => !v);
          }}
        />
        <ToggleRow
          label="打击感 Juice (挤压拉伸 + 落尘粒子)"
          active={juiceOn}
          highlighted={highlightJuice}
          onClick={() => {
            markInteracted();
            setJuiceOn((v) => !v);
          }}
        />
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  active: boolean;
  highlighted?: boolean;
  onClick: () => void;
}

function ToggleRow({ label, active, highlighted = false, onClick }: ToggleRowProps) {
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
        gap: 10,
        padding: '0 12px',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        textAlign: 'left',
        border: highlighted
          ? '2px solid var(--accent, #C84B31)'
          : `1px solid ${active ? 'var(--status-good, #1E7A46)' : 'var(--border-hairline, rgba(20, 20, 19, 0.12))'}`,
        background: active ? 'var(--bg-subtle, #EFECE4)' : 'var(--bg-surface, #FFFFFF)',
        color: 'var(--ink-primary, #141413)',
      }}
    >
      <span>
        {highlighted ? '★ ' : ''}
        {label}
      </span>
      <span
        style={{
          fontFamily: 'var(--font-mono, monospace)',
          color: active ? 'var(--status-good, #1E7A46)' : 'var(--ink-muted, #6E6C66)',
          flexShrink: 0,
        }}
      >
        {active ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}
