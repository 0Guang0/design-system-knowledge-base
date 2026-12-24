import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';
import {
  VARS,
  useInteractedOnce,
  usePrefersReducedMotion,
  useThemeMode,
} from './shared';

const LOGICAL_W = 480;
const LOGICAL_H = 236;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function applyEv(
  rgb: readonly [number, number, number],
  ev: number
): [number, number, number] {
  const gain = Math.pow(2, ev);
  // Soft shoulder roll-off simulating HDR -> display tone mapping
  const map = (ch: number): number => {
    const lin = Math.pow(clamp(ch / 255, 0, 1), 2.2) * gain;
    const mapped = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
    return Math.round(Math.pow(clamp(mapped, 0, 1), 1 / 2.2) * 255);
  };
  return [map(rgb[0]), map(rgb[1]), map(rgb[2])];
}

function rgbCss(c: readonly [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${c[0]}, ${c[1]}, ${c[2]})`
    : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

function drawPoolScene(
  ctx: CanvasRenderingContext2D,
  state: {
    gaze: number; // 0 = dark graffiti wall, 1 = sunlit window
    ev: number;
    bounceOn: boolean;
    delitOn: boolean;
    time: number;
    isDark: boolean;
    reducedMotion: boolean;
  }
): void {
  const { gaze, ev, bounceOn, delitOn, time, isDark, reducedMotion } = state;
  const w = LOGICAL_W;
  const h = LOGICAL_H;

  // Camera pan shifts horizontally as gaze moves from dark wall (left) to bright window (right)
  const panX = (0.5 - gaze) * 44;

  // Base ceiling & wall tones in linear-ish artistic sRGB before EV transform
  const ceilBase: [number, number, number] = isDark ? [24, 28, 30] : [42, 48, 49];
  const backWallBase: [number, number, number] = bounceOn ? [38, 76, 68] : [20, 22, 24];
  const leftWallBase: [number, number, number] = bounceOn ? [30, 62, 54] : [11, 12, 14];
  const rightTileBase: [number, number, number] = bounceOn ? [56, 118, 102] : [36, 48, 46];
  const waterDeep: [number, number, number] = bounceOn ? [26, 124, 110] : [16, 44, 48];
  const waterShallow: [number, number, number] = bounceOn ? [68, 178, 152] : [34, 72, 74];

  // Clear backdrop
  ctx.fillStyle = rgbCss(applyEv(ceilBase, ev));
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(panX, 0);

  // Far back wall
  const farLeft = 86;
  const farRight = 398;
  const farTop = 44;
  const farBottom = 148;
  ctx.fillStyle = rgbCss(applyEv(backWallBase, ev));
  ctx.fillRect(farLeft, farTop, farRight - farLeft, farBottom - farTop);

  // Sunlit giant window (right side of far wall)
  const winX = 224;
  const winY = 52;
  const winW = 152;
  const winH = 88;
  const winGain = 1.6 + gaze * 0.45;
  const skyRaw: [number, number, number] = [255, 246, 222];
  const skyColor = applyEv(skyRaw, ev + winGain);
  const winClip = ev + winGain > 2.35;

  const winGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  winGrad.addColorStop(0, rgbCss(skyColor));
  winGrad.addColorStop(1, rgbCss(applyEv([218, 242, 232], ev + winGain * 0.72)));
  ctx.fillStyle = winGrad;
  ctx.fillRect(winX, winY, winW, winH);

  // Window mullions & arches
  const frameCol = rgbCss(applyEv([28, 36, 34], ev));
  ctx.fillStyle = frameCol;
  ctx.fillRect(winX + winW * 0.33 - 2, winY, 4, winH);
  ctx.fillRect(winX + winW * 0.66 - 2, winY, 4, winH);
  ctx.fillRect(winX, winY + winH * 0.48 - 2, winW, 4);
  ctx.strokeStyle = frameCol;
  ctx.lineWidth = 4;
  ctx.strokeRect(winX, winY, winW, winH);

  // Faint blown-out indicator stripe only if heavily clipped
  if (winClip) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(winX + 2, winY + 2, winW - 4, winH - 4);
  }

  // Ceiling rafters with bounce underside illumination
  ctx.fillStyle = rgbCss(applyEv(ceilBase, ev));
  ctx.beginPath();
  ctx.moveTo(-60, 0);
  ctx.lineTo(w + 60, 0);
  ctx.lineTo(farRight, farTop);
  ctx.lineTo(farLeft, farTop);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i += 1) {
    const t = (i + 1) / 5;
    const beamY = t * farTop;
    const lx = -60 + (farLeft + 60) * t;
    const rx = w + 60 - (w + 60 - farRight) * t;
    ctx.fillStyle = rgbCss(applyEv(bounceOn ? [46, 86, 76] : [20, 22, 24], ev));
    ctx.fillRect(lx, beamY, rx - lx, 5);
  }

  // Left dark graffiti wall (perspective trapezoid)
  const leftGrad = ctx.createLinearGradient(-40, 0, farLeft, 0);
  leftGrad.addColorStop(0, rgbCss(applyEv(leftWallBase, ev)));
  leftGrad.addColorStop(
    1,
    rgbCss(applyEv(bounceOn ? [48, 108, 92] : [14, 16, 18], ev))
  );
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(-60, 0);
  ctx.lineTo(farLeft, farTop);
  ctx.lineTo(farLeft, farBottom);
  ctx.lineTo(-60, h);
  ctx.closePath();
  ctx.fill();

  // Green bounce glow climbing up the dark wall when bounceOn
  if (bounceOn) {
    const bounceGlow = ctx.createLinearGradient(0, farBottom + 20, 0, farTop + 12);
    bounceGlow.addColorStop(0, rgbCss(applyEv([64, 188, 148], ev), 0.42));
    bounceGlow.addColorStop(1, rgbCss(applyEv([34, 96, 80], ev), 0.04));
    ctx.fillStyle = bounceGlow;
    ctx.beginPath();
    ctx.moveTo(-60, 12);
    ctx.lineTo(farLeft, farTop);
    ctx.lineTo(farLeft, farBottom);
    ctx.lineTo(-60, h);
    ctx.closePath();
    ctx.fill();
  }

  // Graffiti mural on left wall ("04 / AL") - reveals bounce light & AE lift clearly
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-60, 0);
  ctx.lineTo(farLeft, farTop);
  ctx.lineTo(farLeft, farBottom);
  ctx.lineTo(-60, h);
  ctx.closePath();
  ctx.clip();

  // Stylized mural blocks & spray tags
  const tagWarm = applyEv(bounceOn ? [216, 118, 72] : [44, 24, 18], ev);
  const tagTeal = applyEv(bounceOn ? [88, 206, 178] : [20, 34, 34], ev);
  const tagCream = applyEv(bounceOn ? [220, 224, 198] : [36, 36, 32], ev);

  ctx.save();
  ctx.translate(18, 96);
  ctx.transform(1, -0.22, 0, 1, 0, 0);
  ctx.fillStyle = rgbCss(tagWarm, 0.92);
  ctx.fillRect(-10, -24, 26, 44);
  ctx.fillStyle = rgbCss(tagTeal, 0.92);
  ctx.beginPath();
  ctx.arc(32, 4, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgbCss(tagCream, 0.92);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('04', -4, 4);
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('POOL', 18, 30);
  ctx.restore();

  // Subtle grime & waterline on left wall when delitOn
  if (delitOn) {
    ctx.strokeStyle = rgbCss(applyEv([22, 34, 28], ev), 0.55);
    ctx.lineWidth = 1;
    for (let x = 2; x < farLeft; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x + 2, 138 + ((x * 7) % 18));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Right green ceramic tile wall
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(farRight, farTop);
  ctx.lineTo(w + 60, 0);
  ctx.lineTo(w + 60, h);
  ctx.lineTo(farRight, farBottom);
  ctx.closePath();
  ctx.fillStyle = rgbCss(applyEv(rightTileBase, ev));
  ctx.fill();
  ctx.clip();

  // Tile grid + Delit weathering vs fake baked white highlights
  const cols = 6;
  const rows = 7;
  for (let r = 0; r < rows; r += 1) {
    const ry0 = r / rows;
    const ry1 = (r + 1) / rows;
    for (let c = 0; c < cols; c += 1) {
      const cx0 = c / cols;
      const cx1 = (c + 1) / cols;
      const x0 = farRight + (w + 60 - farRight) * cx0;
      const x1 = farRight + (w + 60 - farRight) * cx1;
      const topY0 = farTop * (1 - cx0);
      const botY0 = farBottom + (h - farBottom) * cx0;
      const topY1 = farTop * (1 - cx1);
      const botY1 = farBottom + (h - farBottom) * cx1;
      const y00 = topY0 + (botY0 - topY0) * ry0;
      const y01 = topY0 + (botY0 - topY0) * ry1;
      const y10 = topY1 + (botY1 - topY1) * ry0;
      const y11 = topY1 + (botY1 - topY1) * ry1;

      const jitter = ((r * 13 + c * 7) % 5) / 5;
      if (delitOn) {
        // Physically varied tile roughness & rust near waterline
        const rust = r >= 5 ? (r - 4) * 0.22 : 0;
        const base = mixRgb(rightTileBase, [108, 72, 46], rust * (0.6 + jitter * 0.4));
        const specShift = 1 - Math.abs(cx0 - (0.35 + gaze * 0.45)) * 2.1;
        const spec = Math.max(0, specShift) * (0.3 + jitter * 0.35) * (bounceOn ? 1 : 0.65);
        const lit = mixRgb(base, [196, 236, 220], spec * 0.52);
        ctx.fillStyle = rgbCss(applyEv(lit, ev));
        ctx.beginPath();
        ctx.moveTo(x0, y00);
        ctx.lineTo(x1, y10);
        ctx.lineTo(x1, y11);
        ctx.lineTo(x0, y01);
        ctx.closePath();
        ctx.fill();

        // Mortar grout & rain streak wear
        ctx.strokeStyle = rgbCss(applyEv([22, 34, 30], ev), 0.72);
        ctx.lineWidth = 1;
        ctx.stroke();
        if (c === 1 || c === 3) {
          ctx.fillStyle = rgbCss(applyEv([38, 42, 32], ev), 0.24);
          ctx.fillRect(x0 + 3, y00, 3, (y01 - y00) * 1.15);
        }
      } else {
        // Flat unweathered tile with baked dead-white fake specular blob
        ctx.fillStyle = rgbCss(applyEv(rightTileBase, ev));
        ctx.beginPath();
        ctx.moveTo(x0, y00);
        ctx.lineTo(x1, y10);
        ctx.lineTo(x1, y11);
        ctx.lineTo(x0, y01);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rgbCss(applyEv([232, 240, 238], ev), 0.42);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        // Fake static white shine stuck on every tile
        ctx.fillStyle = rgbCss(applyEv([248, 252, 252], ev), 0.62);
        ctx.beginPath();
        ctx.ellipse(
          (x0 + x1) * 0.52,
          (y00 + y11) * 0.48,
          Math.max(2, (x1 - x0) * 0.22),
          Math.max(2, (y01 - y00) * 0.16),
          -0.35,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Pool deck apron & basin
  const deckCol = rgbCss(applyEv(bounceOn ? [66, 90, 82] : [30, 32, 34], ev));
  ctx.fillStyle = deckCol;
  ctx.beginPath();
  ctx.moveTo(-60, h);
  ctx.lineTo(farLeft, farBottom);
  ctx.lineTo(farRight, farBottom);
  ctx.lineTo(w + 60, h);
  ctx.closePath();
  ctx.fill();

  // Pool water polygon
  const waterGrad = ctx.createLinearGradient(0, farBottom + 6, 0, h);
  waterGrad.addColorStop(0, rgbCss(applyEv(waterDeep, ev)));
  waterGrad.addColorStop(1, rgbCss(applyEv(waterShallow, ev)));
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.moveTo(22, h);
  ctx.lineTo(106, farBottom + 8);
  ctx.lineTo(372, farBottom + 8);
  ctx.lineTo(446, h);
  ctx.closePath();
  ctx.fill();

  // Sun shaft & caustic shimmer over water
  const shaftAlpha = bounceOn ? 0.22 : 0.08;
  const shaftGrad = ctx.createLinearGradient(winX + winW * 0.5, winY + winH, 128, h);
  shaftGrad.addColorStop(0, rgbCss(applyEv([245, 250, 224], ev + 0.5), shaftAlpha * 1.6));
  shaftGrad.addColorStop(1, rgbCss(applyEv([82, 210, 174], ev), 0));
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(winX + 12, winY + winH);
  ctx.lineTo(winX + winW - 8, winY + winH);
  ctx.lineTo(240, h);
  ctx.lineTo(92, h);
  ctx.closePath();
  ctx.fill();

  // Gentle water ripples
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(22, h);
  ctx.lineTo(106, farBottom + 8);
  ctx.lineTo(372, farBottom + 8);
  ctx.lineTo(446, h);
  ctx.closePath();
  ctx.clip();

  const phase = reducedMotion ? 0 : time * 1.8;
  ctx.strokeStyle = rgbCss(
    applyEv(bounceOn ? [150, 240, 216] : [90, 126, 130], ev),
    bounceOn ? 0.48 : 0.22
  );
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const ry = farBottom + 20 + i * 12;
    const rx = 140 + ((i * 53) % 160) + Math.sin(phase + i * 1.3) * 8;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 28 + (i % 3) * 10, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Floating Lifebuoy (probes/bounce reflection showcase!)
  const bob = reducedMotion ? 0 : Math.sin(time * 2.1) * 2.6;
  const buoyX = 188;
  const buoyY = 188 + bob;

  // Water contact ring
  ctx.strokeStyle = rgbCss(applyEv(bounceOn ? [168, 246, 224] : [80, 110, 112], ev), 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY + 5, 34, 11, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Buoy shadow underside (eats green bounce light vs dead black)
  ctx.fillStyle = rgbCss(applyEv(bounceOn ? [36, 98, 86] : [8, 9, 10], ev));
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY + 3, 27, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Buoy ring top
  ctx.lineWidth = 9;
  ctx.strokeStyle = rgbCss(applyEv(bounceOn ? [216, 86, 56] : [132, 44, 30], ev));
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY, 22, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // White stripes reflecting probe/bounce tint
  const stripeCol: [number, number, number] = bounceOn ? [196, 232, 222] : [128, 130, 132];
  ctx.strokeStyle = rgbCss(applyEv(stripeCol, ev));
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY, 22, 7.5, 0, -0.35, 0.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY, 22, 7.5, 0, Math.PI - 0.35, Math.PI + 0.25);
  ctx.stroke();

  // Rim highlight from window
  ctx.strokeStyle = rgbCss(applyEv(bounceOn ? [246, 250, 234] : [160, 160, 155], ev), 0.72);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(buoyX, buoyY - 3, 22, 6, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Gaze reticle showing where auto-exposure meter samples luminance
  const meterX = 68 + gaze * 226;
  const meterY = 104 - gaze * 8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(meterX, meterY, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(meterX, meterY, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Corner gaze caption
  const label = gaze < 0.35 ? '测光区：暗室涂鸦墙' : gaze > 0.65 ? '测光区：阳光大窗' : '测光区：池面过渡带';
  ctx.fillStyle = 'rgba(12, 14, 16, 0.72)';
  ctx.fillRect(10, 10, 152, 24);
  ctx.fillStyle = '#F7F5F0';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(label, 18, 26);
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

export function AutoExposureLab({ focusAspect, onInteracted }: DemoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeMode = useThemeMode();
  const reducedMotion = usePrefersReducedMotion();
  const markInteracted = useInteractedOnce(onInteracted);

  const [gazePct, setGazePct] = useState(24);
  const [autoExposureOn, setAutoExposureOn] = useState(true);
  const [bounceOn, setBounceOn] = useState(true);
  const [delitOn, setDelitOn] = useState(true);
  const [displayEv, setDisplayEv] = useState(0);

  const gaze = gazePct / 100;
  const targetEv = useMemo(() => {
    if (!autoExposureOn) return 0;
    // Looking at dark wall raises EV aggressively (worse when bounce is off!)
    const darknessBoost = bounceOn ? 0.95 : 2.15;
    const raw = (1 - gaze) * darknessBoost - gaze * 1.35;
    return clamp(raw, -1.6, 2.3);
  }, [autoExposureOn, bounceOn, gaze]);

  const animStateRef = useRef({
    currentEv: 0,
    targetEv: 0,
    gaze: 0.24,
    bounceOn: true,
    delitOn: true,
    isDark: themeMode === 'precision-dark',
    reducedMotion,
    lastReportedEv: 0,
  });

  useEffect(() => {
    animStateRef.current.targetEv = targetEv;
    animStateRef.current.gaze = gaze;
    animStateRef.current.bounceOn = bounceOn;
    animStateRef.current.delitOn = delitOn;
    animStateRef.current.isDark = themeMode === 'precision-dark';
    animStateRef.current.reducedMotion = reducedMotion;
    if (reducedMotion) {
      animStateRef.current.currentEv = targetEv;
      setDisplayEv(targetEv);
    }
  }, [targetEv, gaze, bounceOn, delitOn, themeMode, reducedMotion]);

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
    let elapsed = 0;

    const frame = (now: number): void => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const s = animStateRef.current;
      if (s.reducedMotion) {
        s.currentEv = s.targetEv;
      } else {
        const ease = 1 - Math.exp(-dt * 4.2);
        s.currentEv += (s.targetEv - s.currentEv) * ease;
      }

      if (Math.abs(s.currentEv - s.lastReportedEv) > 0.03) {
        s.lastReportedEv = s.currentEv;
        setDisplayEv(s.currentEv);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawPoolScene(ctx, {
        gaze: s.gaze,
        ev: s.currentEv,
        bounceOn: s.bounceOn,
        delitOn: s.delitOn,
        time: elapsed,
        isDark: s.isDark,
        reducedMotion: s.reducedMotion,
      });
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const headroomStops = useMemo(() => {
    const peakEv = displayEv + 1.6 + gaze * 0.45;
    return clamp(3.4 - peakEv, -0.8, 3.8);
  }, [displayEv, gaze]);

  const abMisleading = autoExposureOn && !bounceOn && gaze < 0.55;
  const diagnosis = useMemo(() => {
    if (abMisleading) {
      return {
        tone: 'bad' as const,
        text: '陷阱告警：未锁曝光就做 A/B 对比！反弹光已关，但自动曝光把暗墙硬拉亮 +EV，骗过肉眼误以为“反弹光没区别”。',
      };
    }
    if (autoExposureOn) {
      return {
        tone: 'warn' as const,
        text: '自动曝光运行中：瞳孔随视线平滑调光。铁律——凡做材质/反弹光 A/B 对比，必须先关闭 Auto-Exposure 锁定 EV 0.0。',
      };
    }
    if (!bounceOn) {
      return {
        tone: 'bad' as const,
        text: '锁曝光对比已揭穿真相：EV 0.0 下关闭反弹光，暗墙涂鸦与漂浮救生圈背光面瞬间死黑，层次完全塌陷。',
      };
    }
    if (!delitOn) {
      return {
        tone: 'warn' as const,
        text: '已锁曝光验光（可靠）：反弹光正常托底，但瓷砖关闭了 Delit 去高光基色，贴图自带假死白高光不随视角变化。',
      };
    }
    return {
      tone: 'good' as const,
      text: '锁曝光对比可靠：EV 0.0 真实保留池水绿反弹光、救生圈吃色与去高光瓷砖磨损质感。',
    };
  }, [abMisleading, autoExposureOn, bounceOn, delitOn]);

  const diagColor =
    diagnosis.tone === 'bad'
      ? VARS.bad
      : diagnosis.tone === 'good'
        ? VARS.good
        : VARS.accent;

  const highlightBounce = focusAspect === 'probes' || focusAspect === 'bounce';
  const highlightDelit = focusAspect === 'delit';

  return (
    <div style={cardStyle}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 6,
          marginBottom: 10,
        }}
      >
        <TelemetryCell
          label="EV 曝光"
          value={`${displayEv >= 0 ? '+' : ''}${displayEv.toFixed(1)}${autoExposureOn ? '' : ' 锁'}`}
          tone={autoExposureOn ? 'warn' : 'good'}
        />
        <TelemetryCell
          label="HDR 余量"
          value={headroomStops <= 0 ? 'CLIP!' : `+${headroomStops.toFixed(1)} EV`}
          tone={headroomStops <= 0 ? 'bad' : 'neutral'}
        />
        <TelemetryCell
          label="A/B 可靠性"
          value={autoExposureOn ? '易失真' : '可靠'}
          tone={autoExposureOn ? 'bad' : 'good'}
        />
      </div>

      <div
        style={{
          borderRadius: 10,
          overflow: 'hidden',
          border: `1px solid ${VARS.hairline}`,
          marginBottom: 10,
          background: '#111618',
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
          aria-label="Afterlight 废弃泳池自动曝光、探针反弹光与去高光磨损预览画布"
        />
      </div>

      <div
        style={{
          padding: '9px 11px',
          borderRadius: 8,
          marginBottom: 10,
          background: VARS.subtle,
          border: `1px solid ${diagColor}`,
          color: diagColor,
          fontSize: 13,
          fontWeight: 600,
          lineHeight: 1.45,
        }}
      >
        {diagnosis.text}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setAutoExposureOn(true);
            setBounceOn(false);
            setGazePct(15);
          }}
          style={{
            minHeight: 44,
            flex: '1 1 0',
            minWidth: 0,
            padding: '0 8px',
            borderRadius: 8,
            border: `1px solid ${VARS.bad}`,
            background: VARS.surface,
            color: VARS.bad,
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          踩坑：不锁曝光 A/B
        </button>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setAutoExposureOn(false);
            setBounceOn(true);
            setDelitOn(true);
            setGazePct(22);
          }}
          style={{
            minHeight: 44,
            flex: '1 1 0',
            minWidth: 0,
            padding: '0 8px',
            borderRadius: 8,
            border: `1px solid ${VARS.good}`,
            background: VARS.good,
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          铁律：锁曝光验光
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
          <span>相机视线亮度（暗室涂鸦墙 ↔ 阳光大窗）</span>
          <strong
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              color: VARS.ink,
              flexShrink: 0,
            }}
          >
            {gazePct}%
          </strong>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={gazePct}
          onChange={(e) => {
            markInteracted();
            setGazePct(Number(e.target.value));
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
        <LabSwitchRow
          label="自动曝光适应 Auto-Exposure"
          active={autoExposureOn}
          onText="ON · 平滑调光"
          offText="OFF · 锁 EV 0.0"
          highlighted={false}
          accentWhenOff
          onClick={() => {
            markInteracted();
            setAutoExposureOn((v) => !v);
          }}
        />
        <LabSwitchRow
          label="探针 + 1-Bounce 绿色瓷砖反弹光"
          active={bounceOn}
          onText="ON · 吃光通透"
          offText="OFF · 暗墙死黑"
          highlighted={highlightBounce}
          onClick={() => {
            markInteracted();
            setBounceOn((v) => !v);
          }}
        />
        <LabSwitchRow
          label="Delit 去高光基色 + 程序化磨损"
          active={delitOn}
          onText="ON · 视角响应"
          offText="OFF · 假死白"
          highlighted={highlightDelit}
          onClick={() => {
            markInteracted();
            setDelitOn((v) => !v);
          }}
        />
      </div>
    </div>
  );
}

interface TelemetryCellProps {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'warn' | 'neutral';
}

function TelemetryCell({ label, value, tone }: TelemetryCellProps) {
  const color =
    tone === 'good'
      ? VARS.good
      : tone === 'bad'
        ? VARS.bad
        : tone === 'warn'
          ? VARS.accent
          : VARS.ink;

  return (
    <div
      style={{
        background: VARS.subtle,
        border: `1px solid ${VARS.hairline}`,
        borderRadius: 8,
        padding: '6px 8px',
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontSize: 12,
          color: VARS.muted,
          lineHeight: 1.2,
          marginBottom: 2,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontFamily: VARS.mono,
          fontSize: 12,
          fontWeight: 700,
          color,
          lineHeight: 1.2,
        }}
      >
        {value}
      </div>
    </div>
  );
}

interface LabSwitchRowProps {
  label: string;
  active: boolean;
  onText: string;
  offText: string;
  highlighted: boolean;
  accentWhenOff?: boolean;
  onClick: () => void;
}

function LabSwitchRow({
  label,
  active,
  onText,
  offText,
  highlighted,
  accentWhenOff = false,
  onClick,
}: LabSwitchRowProps) {
  const statusColor = accentWhenOff
    ? active
      ? VARS.accent
      : VARS.good
    : active
      ? VARS.good
      : VARS.bad;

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
          textAlign: 'right',
        }}
      >
        {active ? onText : offText}
      </span>
    </button>
  );
}
