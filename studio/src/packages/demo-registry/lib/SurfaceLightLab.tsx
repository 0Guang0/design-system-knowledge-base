import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

const RENDER_W = 240;
const RENDER_H = 160;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface LightSource {
  dir: Vec3;
  color: Vec3;
  intensity: number;
}

function norm3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function acesToneMap(x: number): number {
  const v = Math.max(0, x);
  return clamp01((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14));
}

function toLinear(c: number): number {
  return Math.pow(clamp01(c), 2.2);
}

function toSrgbByte(c: number): number {
  return Math.round(Math.pow(clamp01(c), 1 / 2.2) * 255);
}

// Rotate point around Y then X for a classic 3/4 hero angle on the cube.
const YAW = -0.55;
const PITCH = 0.42;
const COS_Y = Math.cos(YAW);
const SIN_Y = Math.sin(YAW);
const COS_X = Math.cos(PITCH);
const SIN_X = Math.sin(PITCH);

function toBoxLocal(px: number, py: number, pz: number): Vec3 {
  const x1 = px * COS_Y - pz * SIN_Y;
  const z1 = px * SIN_Y + pz * COS_Y;
  const y2 = py * COS_X - z1 * SIN_X;
  const z2 = py * SIN_X + z1 * COS_X;
  return { x: x1, y: y2, z: z2 };
}

function sdRoundedBox(px: number, py: number, pz: number, half: number, radius: number): number {
  const b = half - radius;
  const qx = Math.abs(px) - b;
  const qy = Math.abs(py) - b;
  const qz = Math.abs(pz) - b;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qy, qz), 0);
  return out + inside - radius;
}

function sdBoxWorld(px: number, py: number, pz: number, cx: number, cy: number, cz: number, radius: number): number {
  const l = toBoxLocal(px - cx, py - cy, pz - cz);
  return sdRoundedBox(l.x, l.y, l.z, 0.56, radius);
}

function boxNormal(px: number, py: number, pz: number, cx: number, cy: number, cz: number, radius: number): Vec3 {
  const eps = 0.0025;
  const dx =
    sdBoxWorld(px + eps, py, pz, cx, cy, cz, radius) -
    sdBoxWorld(px - eps, py, pz, cx, cy, cz, radius);
  const dy =
    sdBoxWorld(px, py + eps, pz, cx, cy, cz, radius) -
    sdBoxWorld(px, py - eps, pz, cx, cy, cz, radius);
  const dz =
    sdBoxWorld(px, py, pz + eps, cx, cy, cz, radius) -
    sdBoxWorld(px, py, pz - eps, cx, cy, cz, radius);
  return norm3(dx, dy, dz);
}

function ggxDistribution(ndh: number, alpha: number): number {
  const a2 = alpha * alpha;
  const denom = ndh * ndh * (a2 - 1) + 1;
  return a2 / Math.max(1e-5, Math.PI * denom * denom);
}

function smithG1(ndv: number, alpha: number): number {
  const k = ((alpha + 1) * (alpha + 1)) / 8;
  return ndv / Math.max(1e-5, ndv * (1 - k) + k);
}

function renderPbrScene(
  canvas: HTMLCanvasElement,
  params: {
    roughness: number;
    metallic: number;
    bevel: boolean;
    threePoint: boolean;
    aces: boolean;
    isDark: boolean;
  },
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const img = ctx.createImageData(RENDER_W, RENDER_H);
  const data = img.data;

  const rough = Math.max(0.05, Math.min(0.95, params.roughness));
  const metal = clamp01(params.metallic);
  const alpha = rough * rough;
  const bevelRadius = params.bevel ? 0.14 : 0.004;

  // Base albedo: warm ceramic terracotta / brushed bronze-gold feel for metal
  const albedoR = toLinear(metal > 0.5 ? 0.88 : 0.78);
  const albedoG = toLinear(metal > 0.5 ? 0.67 : 0.42);
  const albedoB = toLinear(metal > 0.5 ? 0.48 : 0.34);

  const f0R = 0.04 * (1 - metal) + albedoR * metal;
  const f0G = 0.04 * (1 - metal) + albedoG * metal;
  const f0B = 0.04 * (1 - metal) + albedoB * metal;

  const keyLight: LightSource = {
    dir: norm3(-0.62, 0.72, 0.64),
    color: { x: 1.0, y: 0.96, z: 0.9 },
    intensity: params.threePoint ? 3.2 : 4.2,
  };
  const fillLight: LightSource = {
    dir: norm3(0.82, 0.3, 0.42),
    color: { x: 0.68, y: 0.8, z: 1.0 },
    intensity: 1.05,
  };
  const rimLight: LightSource = {
    dir: norm3(0.28, 0.65, -0.78),
    color: { x: 1.0, y: 0.92, z: 0.82 },
    intensity: 1.75,
  };
  const lights = params.threePoint ? [keyLight, fillLight, rimLight] : [keyLight];

  const sphereC = { x: -0.92, y: 0.02, z: 0.0 };
  const sphereR = 0.62;
  const boxC = { x: 0.88, y: -0.02, z: 0.0 };
  const camZ = 4.05;
  const aspect = RENDER_W / RENDER_H;

  for (let py = 0; py < RENDER_H; py += 1) {
    const sy = 1 - (2 * (py + 0.5)) / RENDER_H;
    const bgMix = clamp01(0.5 + sy * 0.5);
    const bgBaseR = params.isDark ? 0.03 + bgMix * 0.035 : 0.76 + bgMix * 0.14;
    const bgBaseG = params.isDark ? 0.033 + bgMix * 0.036 : 0.74 + bgMix * 0.14;
    const bgBaseB = params.isDark ? 0.042 + bgMix * 0.044 : 0.7 + bgMix * 0.15;

    for (let px = 0; px < RENDER_W; px += 1) {
      const sx = ((2 * (px + 0.5)) / RENDER_W - 1) * aspect;
      const rd = norm3(sx * 0.62, sy * 0.62, -1);

      let hit = false;
      let hitN: Vec3 = { x: 0, y: 1, z: 0 };
      let hitP: Vec3 = { x: 0, y: 0, z: 0 };
      let minT = 100;

      // 1) Analytic Sphere intersection
      const ox = -sphereC.x;
      const oy = -sphereC.y;
      const oz = camZ - sphereC.z;
      const b = ox * rd.x + oy * rd.y + oz * rd.z;
      const c = ox * ox + oy * oy + oz * oz - sphereR * sphereR;
      const disc = b * b - c;
      if (disc > 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 0 && t < minT) {
          minT = t;
          hit = true;
          hitP = { x: rd.x * t, y: rd.y * t, z: camZ + rd.z * t };
          hitN = norm3(hitP.x - sphereC.x, hitP.y - sphereC.y, hitP.z - sphereC.z);
        }
      }

      // 2) Ray-marched Rounded/Sharp Box on the right half
      if (sx > -0.2) {
        let t = 2.6;
        for (let step = 0; step < 26; step += 1) {
          const rx = rd.x * t;
          const ry = rd.y * t;
          const rz = camZ + rd.z * t;
          const d = sdBoxWorld(rx, ry, rz, boxC.x, boxC.y, boxC.z, bevelRadius);
          if (d < 0.003) {
            if (t < minT) {
              minT = t;
              hit = true;
              hitP = { x: rx, y: ry, z: rz };
              hitN = boxNormal(rx, ry, rz, boxC.x, boxC.y, boxC.z, bevelRadius);
            }
            break;
          }
          t += d;
          if (t > 5.8) break;
        }
      }

      let outR = bgBaseR;
      let outG = bgBaseG;
      let outB = bgBaseB;

      // Subtle floor contact shadow when no geometry hit
      if (!hit && rd.y < -0.02) {
        const floorT = (-0.64) / rd.y;
        const fx = rd.x * floorT;
        const fz = camZ + rd.z * floorT;
        const dSphere = Math.hypot((fx - sphereC.x) * 0.9, (fz - sphereC.z) * 1.15);
        const dBox = Math.hypot((fx - boxC.x) * 0.85, (fz - boxC.z) * 1.15);
        const shadow = Math.max(
          Math.exp(-dSphere * dSphere * 3.8),
          Math.exp(-dBox * dBox * 3.2),
        );
        const dim = params.isDark ? 0.55 : 0.42;
        const factor = 1 - shadow * dim;
        outR *= factor;
        outG *= factor;
        outB *= factor;
      }

      if (hit) {
        const view = norm3(-rd.x, -rd.y, -rd.z);
        const ndv = Math.max(0.001, dot3(hitN, view));

        let rAcc = 0;
        let gAcc = 0;
        let bAcc = 0;

        for (const light of lights) {
          const ndl = Math.max(0, dot3(hitN, light.dir));
          if (ndl <= 0) continue;
          const h = norm3(light.dir.x + view.x, light.dir.y + view.y, light.dir.z + view.z);
          const ndh = Math.max(0, dot3(hitN, h));
          const vdh = Math.max(0, dot3(view, h));

          const dTerm = ggxDistribution(ndh, alpha);
          const gTerm = smithG1(ndv, alpha) * smithG1(ndl, alpha);
          const fresPow = Math.pow(1 - vdh, 5);
          const fR = f0R + (1 - f0R) * fresPow;
          const fG = f0G + (1 - f0G) * fresPow;
          const fB = f0B + (1 - f0B) * fresPow;

          const specDenom = Math.max(1e-4, 4 * ndv * ndl);
          const specScale = (dTerm * gTerm) / specDenom;

          const diffFactor = (1 - metal) / Math.PI;
          const rad = light.intensity * ndl;

          rAcc += ((1 - fR) * diffFactor * albedoR + fR * specScale) * light.color.x * rad;
          gAcc += ((1 - fG) * diffFactor * albedoG + fG * specScale) * light.color.y * rad;
          bAcc += ((1 - fB) * diffFactor * albedoB + fB * specScale) * light.color.z * rad;
        }

        // IBL hemisphere reflection vs dead black single-light ambient
        if (params.threePoint) {
          const reflY = 2 * ndv * hitN.y - view.y;
          const skyMix = clamp01(reflY * 0.5 + 0.5);
          const envR = 0.08 + skyMix * 0.42;
          const envG = 0.08 + skyMix * 0.44;
          const envB = 0.09 + skyMix * 0.5;
          const gloss = 1 - rough;
          const fresIbl = Math.pow(1 - ndv, 4);
          const iblR = f0R + (Math.max(gloss, f0R) - f0R) * fresIbl;
          const iblG = f0G + (Math.max(gloss, f0G) - f0G) * fresIbl;
          const iblB = f0B + (Math.max(gloss, f0B) - f0B) * fresIbl;
          // Crisp artificial softbox reflection band on smooth surfaces
          const softbox = gloss > 0.2 ? Math.exp(-Math.pow((reflY - 0.55) / (0.14 + rough * 0.42), 2)) * (0.45 + gloss * 1.4) : 0;

          rAcc += (1 - metal) * albedoR * 0.16 * (0.5 + skyMix * 0.5) + iblR * (envR + softbox);
          gAcc += (1 - metal) * albedoG * 0.16 * (0.5 + skyMix * 0.5) + iblG * (envG + softbox);
          bAcc += (1 - metal) * albedoB * 0.16 * (0.5 + skyMix * 0.5) + iblB * (envB + softbox * 1.05);
        } else {
          rAcc += albedoR * 0.012;
          gAcc += albedoG * 0.012;
          bAcc += albedoB * 0.012;
        }

        outR = params.aces ? acesToneMap(rAcc) : clamp01(rAcc);
        outG = params.aces ? acesToneMap(gAcc) : clamp01(gAcc);
        outB = params.aces ? acesToneMap(bAcc) : clamp01(bAcc);
      }

      const idx = (py * RENDER_W + px) * 4;
      data[idx] = toSrgbByte(outR);
      data[idx + 1] = toSrgbByte(outG);
      data[idx + 2] = toSrgbByte(outB);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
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

export function SurfaceLightLab({ focusAspect, onInteracted }: DemoProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interactedRef = useRef(false);

  const [roughness, setRoughness] = useState(0.32);
  const [metallic, setMetallic] = useState(0.35);
  const [bevel, setBevel] = useState(true);
  const [threePoint, setThreePoint] = useState(true);
  const [aces, setAces] = useState(true);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.getAttribute('data-theme') === 'precision-dark';
  });

  useEffect(() => {
    const syncTheme = (): void => {
      setIsDark(document.documentElement.getAttribute('data-theme') === 'precision-dark');
    };
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const markInteracted = useCallback(() => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  }, [onInteracted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const raf = requestAnimationFrame(() => {
      renderPbrScene(canvas, { roughness, metallic, bevel, threePoint, aces, isDark });
    });
    return () => cancelAnimationFrame(raf);
  }, [roughness, metallic, bevel, threePoint, aces, isDark]);

  const diagnosis = useMemo(() => {
    const missing: string[] = [];
    if (!bevel) missing.push('零倒角假边');
    if (!threePoint) missing.push('单点光暗面死黑');
    if (!aces) missing.push('高光硬截断');

    if (missing.length === 3) {
      return {
        tone: 'bad' as const,
        text: '死黑塑料盒警告：单点光 + 零倒角 + 高光截断同时出现，模型发假且暗面吞没细节',
      };
    }
    if (missing.length > 0) {
      return {
        tone: 'warn' as const,
        text: `待优化项：${missing.join(' / ')}`,
      };
    }
    return {
      tone: 'good' as const,
      text: '物理质感达标：IBL 托底暗面 + 倒角接住高光 + ACES 柔和高光过渡',
    };
  }, [bevel, threePoint, aces]);

  const diagBorder =
    diagnosis.tone === 'bad'
      ? 'var(--status-bad, #B92B27)'
      : diagnosis.tone === 'good'
        ? 'var(--status-good, #1E7A46)'
        : 'var(--accent, #C84B31)';

  return (
    <div style={cardStyle}>
      <div
        style={{
          borderRadius: 10,
          overflow: 'hidden',
          border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
          marginBottom: 10,
          background: isDark ? '#0E0F12' : '#D9D4CB',
        }}
      >
        <canvas
          ref={canvasRef}
          width={RENDER_W}
          height={RENDER_H}
          style={{ width: '100%', height: 'auto', aspectRatio: '3 / 2', display: 'block' }}
          aria-label="PBR 球体与倒角立方体光照预览"
        />
      </div>

      <div
        style={{
          padding: '8px 10px',
          borderRadius: 8,
          marginBottom: 10,
          background: 'var(--bg-subtle, #EFECE4)',
          border: `1px solid ${diagBorder}`,
          color: diagnosis.tone === 'bad' ? 'var(--status-bad, #B92B27)' : diagnosis.tone === 'good' ? 'var(--status-good, #1E7A46)' : 'var(--accent, #C84B31)',
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1.4,
        }}
      >
        {diagnosis.text}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setBevel(false);
            setThreePoint(false);
            setAces(false);
            setRoughness(0.45);
            setMetallic(0);
          }}
          style={{
            minHeight: 44,
            flex: 1,
            borderRadius: 8,
            border: '1px solid var(--status-bad, #B92B27)',
            background: 'var(--bg-surface, #FFFFFF)',
            color: 'var(--status-bad, #B92B27)',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          预设：死黑塑料盒
        </button>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setBevel(true);
            setThreePoint(true);
            setAces(true);
            setRoughness(0.28);
            setMetallic(0.6);
          }}
          style={{
            minHeight: 44,
            flex: 1,
            borderRadius: 8,
            border: '1px solid var(--status-good, #1E7A46)',
            background: 'var(--status-good, #1E7A46)',
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          预设：电影级质感
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 10, marginBottom: 8 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: 'var(--ink-secondary, #4A4945)', minWidth: 0 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono, monospace)', gap: 8 }}>
            <span>粗糙度 Roughness</span>
            <strong>{roughness.toFixed(2)}</strong>
          </span>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.02}
            value={roughness}
            onChange={(e) => {
              markInteracted();
              setRoughness(Number(e.target.value));
            }}
            style={{ width: '100%', minHeight: 44, accentColor: 'var(--accent, #C84B31)', cursor: 'pointer' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: 'var(--ink-secondary, #4A4945)', minWidth: 0 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono, monospace)', gap: 8 }}>
            <span>金属度 Metallic</span>
            <strong>{metallic.toFixed(2)}</strong>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={metallic}
            onChange={(e) => {
              markInteracted();
              setMetallic(Number(e.target.value));
            }}
            style={{ width: '100%', minHeight: 44, accentColor: 'var(--accent, #C84B31)', cursor: 'pointer' }}
          />
        </label>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 6 }}>
        <SwitchButton
          label="倒角高光 Bevel"
          active={bevel}
          onLabel="倒角受光亮边"
          offLabel="0px 锐利假边"
          highlighted={focusAspect === 'bevel'}
          onClick={() => {
            markInteracted();
            setBevel((v) => !v);
          }}
        />
        <SwitchButton
          label="布光 Lighting"
          active={threePoint}
          onLabel="三点光 + IBL 环境补光"
          offLabel="单点死黑"
          highlighted={focusAspect === 'lighting'}
          onClick={() => {
            markInteracted();
            setThreePoint((v) => !v);
          }}
        />
        <SwitchButton
          label="色调映射 Tone Mapping"
          active={aces}
          onLabel="ACES 电影级过渡"
          offLabel="生硬截断 Clip"
          highlighted={focusAspect === 'aces'}
          onClick={() => {
            markInteracted();
            setAces((v) => !v);
          }}
        />
      </div>
    </div>
  );
}

interface SwitchButtonProps {
  label: string;
  active: boolean;
  onLabel: string;
  offLabel: string;
  highlighted: boolean;
  onClick: () => void;
}

function SwitchButton({ label, active, onLabel, offLabel, highlighted, onClick }: SwitchButtonProps) {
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
        padding: '0 12px',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        textAlign: 'left',
        border: highlighted
          ? '2px solid var(--accent, #C84B31)'
          : `1px solid ${active ? 'var(--status-good, #1E7A46)' : 'var(--status-bad, #B92B27)'}`,
        background: 'var(--bg-subtle, #EFECE4)',
        color: 'var(--ink-primary, #141413)',
      }}
    >
      <span>
        {highlighted ? '★ ' : ''}
        {label}
      </span>
      <span
        style={{
          fontSize: 11,
          fontFamily: 'var(--font-mono, monospace)',
          color: active ? 'var(--status-good, #1E7A46)' : 'var(--status-bad, #B92B27)',
          textAlign: 'right',
        }}
      >
        {active ? onLabel : offLabel}
      </span>
    </button>
  );
}
