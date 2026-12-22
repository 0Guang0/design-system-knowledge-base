import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type LabMode = 'curve' | 'stagger';
type StaggerPreset = 0 | 45 | 140;

interface SpringState {
  value: number;
  velocity: number;
}

interface SpringSample {
  t: number;
  x: number;
  v: number;
}

const STAGGER_ITEM_MS = 280;
const STAGGER_COUNT = 5;
const STAGGER_CAP_MS = 600;
const EASING_DURATION_MS = 520;
const PUCK_SIZE = 24;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function cubicBezierY(t: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const sampleX = (u: number): number =>
    3 * (1 - u) * (1 - u) * u * p1x + 3 * (1 - u) * u * u * p2x + u * u * u;
  const sampleDerivX = (u: number): number =>
    3 * (1 - u) * (1 - u) * p1x + 6 * (1 - u) * u * (p2x - p1x) + 3 * u * u * (1 - p2x);
  const sampleY = (u: number): number =>
    3 * (1 - u) * (1 - u) * u * p1y + 3 * (1 - u) * u * u * p2y + u * u * u;

  let u = clamp(t, 0, 1);
  for (let i = 0; i < 6; i += 1) {
    const err = sampleX(u) - t;
    const dx = sampleDerivX(u);
    if (Math.abs(err) < 1e-5 || Math.abs(dx) < 1e-6) {
      break;
    }
    u = clamp(u - err / dx, 0, 1);
  }
  return sampleY(u);
}

/**
 * Closed-form analytical damped spring solver (mass = 1).
 * Preserves exact position and velocity across arbitrary frame rates and interruptions.
 */
function solveSpring(
  from: number,
  target: number,
  v0: number,
  stiffness: number,
  damping: number,
  timeSec: number,
): SpringState {
  const t = Math.max(0, timeSec);
  const d0 = from - target;
  const w0 = Math.sqrt(Math.max(1, stiffness));
  const zeta = damping / (2 * w0);

  if (zeta < 0.999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * w0 * t);
    const a = d0;
    const b = (v0 + zeta * w0 * d0) / wd;
    const cos = Math.cos(wd * t);
    const sin = Math.sin(wd * t);
    const x = target + decay * (a * cos + b * sin);
    const v =
      decay *
      ((-zeta * w0 * a + wd * b) * cos + (-zeta * w0 * b - wd * a) * sin);
    return { value: x, velocity: v };
  }

  if (zeta <= 1.001) {
    const decay = Math.exp(-w0 * t);
    const a = d0;
    const b = v0 + w0 * d0;
    const x = target + decay * (a + b * t);
    const v = decay * (b - w0 * (a + b * t));
    return { value: x, velocity: v };
  }

  const root = Math.sqrt(zeta * zeta - 1);
  const r1 = -w0 * (zeta - root);
  const r2 = -w0 * (zeta + root);
  const c2 = (v0 - r1 * d0) / (r2 - r1);
  const c1 = d0 - c2;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  return {
    value: target + c1 * e1 + c2 * e2,
    velocity: c1 * r1 * e1 + c2 * r2 * e2,
  };
}

function getDampingLabel(stiffness: number, damping: number): { label: string; tone: 'good' | 'accent' | 'muted' } {
  const zeta = damping / (2 * Math.sqrt(Math.max(1, stiffness)));
  if (zeta < 0.85) return { label: `欠阻尼 ζ=${zeta.toFixed(2)} · 有弹性回弹`, tone: 'accent' };
  if (zeta <= 1.15) return { label: `临界阻尼 ζ=${zeta.toFixed(2)} · 干脆落位`, tone: 'good' };
  return { label: `过阻尼 ζ=${zeta.toFixed(2)} · 阻尼偏肉`, tone: 'muted' };
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent): void => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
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

const tabBtnBase: CSSProperties = {
  minHeight: 44,
  flex: 1,
  padding: '8px 10px',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
  background: 'var(--bg-subtle, #EFECE4)',
  color: 'var(--ink-secondary, #4A4945)',
  transition: 'background 160ms ease, color 160ms ease, border-color 160ms ease',
};

const tabBtnActive: CSSProperties = {
  background: 'var(--accent, #C84B31)',
  color: 'var(--accent-contrast, #FFFFFF)',
  borderColor: 'var(--accent, #C84B31)',
};

export function EasingSpringLab({ focusAspect, onInteracted }: DemoProps) {
  const reducedMotion = usePrefersReducedMotion();
  const interactedRef = useRef(false);
  const [mode, setMode] = useState<LabMode>(focusAspect === 'stagger' ? 'stagger' : 'curve');

  // Curve / Spring state
  const [stiffness, setStiffness] = useState<number>(190);
  const [damping, setDamping] = useState<number>(14);
  const [target, setTarget] = useState<0 | 1>(0);
  const [interruptCount, setInterruptCount] = useState<number>(0);
  const [liveVelocity, setLiveVelocity] = useState<number>(0);

  // Stagger state
  const [staggerDelay, setStaggerDelay] = useState<StaggerPreset>(45);
  const [staggerVisible, setStaggerVisible] = useState<boolean[]>([true, true, true, true, true]);
  const staggerTimersRef = useRef<number[]>([]);

  // Animation refs for zero-jank 60fps updates
  const trackRef = useRef<HTMLDivElement | null>(null);
  const linearPuckRef = useRef<HTMLDivElement | null>(null);
  const bezierPuckRef = useRef<HTMLDivElement | null>(null);
  const springPuckRef = useRef<HTMLDivElement | null>(null);
  const curveDotRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number>(0);
  const simRef = useRef({
    linearVal: 0,
    linearFrom: 0,
    bezierVal: 0,
    bezierFrom: 0,
    springVal: 0,
    springFrom: 0,
    springV0: 0,
    springVel: 0,
    startTime: 0,
    target: 0 as 0 | 1,
    active: false,
  });

  const markInteracted = useCallback(() => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  }, [onInteracted]);

  useEffect(() => {
    if (focusAspect === 'stagger') {
      setMode('stagger');
    }
  }, [focusAspect]);

  const applyPuckPositions = useCallback((linearV: number, bezierV: number, springV: number, elapsedSec: number) => {
    const trackWidth = trackRef.current?.clientWidth ?? 280;
    const travel = Math.max(0, trackWidth - PUCK_SIZE - 8);
    if (linearPuckRef.current) {
      linearPuckRef.current.style.transform = `translate3d(${(linearV * travel).toFixed(2)}px, 0, 0)`;
    }
    if (bezierPuckRef.current) {
      bezierPuckRef.current.style.transform = `translate3d(${(bezierV * travel).toFixed(2)}px, 0, 0)`;
    }
    if (springPuckRef.current) {
      springPuckRef.current.style.transform = `translate3d(${(springV * travel).toFixed(2)}px, 0, 0)`;
    }
    if (curveDotRef.current) {
      const clampedT = clamp(elapsedSec / 1.2, 0, 1);
      const cx = 12 + clampedT * 296;
      const cy = 76 - springV * 54;
      curveDotRef.current.setAttribute('cx', cx.toFixed(1));
      curveDotRef.current.setAttribute('cy', cy.toFixed(1));
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== 0) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    simRef.current.active = false;
  }, []);

  useEffect(() => () => {
    stopLoop();
    for (const id of staggerTimersRef.current) {
      window.clearTimeout(id);
    }
    staggerTimersRef.current = [];
  }, [stopLoop]);

  useEffect(() => {
    // Reposition pucks cleanly when switching back to curve mode
    if (mode === 'curve') {
      applyPuckPositions(simRef.current.linearVal, simRef.current.bezierVal, simRef.current.springVal, 0);
    }
  }, [mode, applyPuckPositions]);

  const handleToggleTarget = useCallback(() => {
    markInteracted();
    const sim = simRef.current;
    const wasActive = sim.active;
    const nextTarget: 0 | 1 = sim.target === 0 ? 1 : 0;
    setTarget(nextTarget);
    if (wasActive) {
      setInterruptCount((count) => count + 1);
    }

    if (reducedMotion) {
      stopLoop();
      sim.linearVal = nextTarget;
      sim.bezierVal = nextTarget;
      sim.springVal = nextTarget;
      sim.springVel = 0;
      sim.target = nextTarget;
      setLiveVelocity(0);
      applyPuckPositions(nextTarget, nextTarget, nextTarget, 1.2);
      return;
    }

    stopLoop();
    sim.linearFrom = sim.linearVal;
    sim.bezierFrom = sim.bezierVal;
    sim.springFrom = sim.springVal;
    // Key difference: spring preserves instantaneous velocity on mid-flight reversal.
    sim.springV0 = clamp(sim.springVel, -18, 18);
    sim.target = nextTarget;
    sim.startTime = performance.now();
    sim.active = true;

    let lastHudUpdate = 0;
    const step = (now: number): void => {
      const elapsedMs = Math.max(0, now - sim.startTime);
      const elapsedSec = elapsedMs / 1000;

      const u = clamp(elapsedMs / EASING_DURATION_MS, 0, 1);
      const bez = cubicBezierY(u, 0.22, 1, 0.36, 1);
      sim.linearVal = sim.linearFrom + (sim.target - sim.linearFrom) * u;
      sim.bezierVal = sim.bezierFrom + (sim.target - sim.bezierFrom) * bez;

      const sp = solveSpring(sim.springFrom, sim.target, sim.springV0, stiffness, damping, elapsedSec);
      sim.springVal = sp.value;
      sim.springVel = sp.velocity;

      applyPuckPositions(sim.linearVal, sim.bezierVal, sim.springVal, elapsedSec);

      if (now - lastHudUpdate > 50) {
        lastHudUpdate = now;
        setLiveVelocity(sp.velocity);
      }

      const springSettled =
        Math.abs(sp.value - sim.target) < 0.0015 && Math.abs(sp.velocity) < 0.008;
      if (u >= 1 && (springSettled || elapsedSec >= 3.0)) {
        sim.linearVal = sim.target;
        sim.bezierVal = sim.target;
        sim.springVal = sim.target;
        sim.springVel = 0;
        sim.active = false;
        rafRef.current = 0;
        applyPuckPositions(sim.target, sim.target, sim.target, 1.2);
        setLiveVelocity(0);
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [applyPuckPositions, damping, markInteracted, reducedMotion, stiffness, stopLoop]);

  const replayStagger = useCallback((delay: StaggerPreset) => {
    for (const id of staggerTimersRef.current) {
      window.clearTimeout(id);
    }
    staggerTimersRef.current = [];
    setStaggerVisible([false, false, false, false, false]);

    const kickoff = window.setTimeout(() => {
      for (let i = 0; i < STAGGER_COUNT; i += 1) {
        const timer = window.setTimeout(() => {
          setStaggerVisible((prev) => prev.map((val, idx) => (idx === i ? true : val)));
        }, i * delay);
        staggerTimersRef.current.push(timer);
      }
    }, 30);
    staggerTimersRef.current.push(kickoff);
  }, []);

  const handleSelectStagger = useCallback((preset: StaggerPreset) => {
    markInteracted();
    setStaggerDelay(preset);
    replayStagger(preset);
  }, [markInteracted, replayStagger]);

  const curveData = useMemo(() => {
    const samples: SpringSample[] = [];
    const maxSec = 1.2;
    const steps = 64;
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * maxSec;
      const res = solveSpring(0, 1, 0, stiffness, damping, t);
      samples.push({ t, x: res.value, v: res.velocity });
    }
    const maxAbsV = Math.max(1, ...samples.map((s) => Math.abs(s.v)));
    const springPath = samples
      .map((s, idx) => {
        const px = 12 + (s.t / maxSec) * 296;
        const py = 76 - clamp(s.x, -0.15, 1.35) * 54;
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
    const velocityPath = samples
      .map((s, idx) => {
        const px = 12 + (s.t / maxSec) * 296;
        const py = 76 - (s.v / maxAbsV) * 26;
        return `${idx === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');
    const bezierPoints: string[] = [];
    for (let i = 0; i <= 32; i += 1) {
      const t = (i / 32) * maxSec;
      const u = clamp((t * 1000) / EASING_DURATION_MS, 0, 1);
      const y = cubicBezierY(u, 0.22, 1, 0.36, 1);
      const px = 12 + (t / maxSec) * 296;
      const py = 76 - y * 54;
      bezierPoints.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return {
      springPath,
      velocityPath,
      bezierPath: bezierPoints.join(' '),
    };
  }, [stiffness, damping]);

  const dampingInfo = getDampingLabel(stiffness, damping);
  const totalStaggerMs = (STAGGER_COUNT - 1) * staggerDelay + STAGGER_ITEM_MS;
  const staggerIsSlow = totalStaggerMs > STAGGER_CAP_MS;

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setMode('curve');
          }}
          style={{ ...tabBtnBase, ...(mode === 'curve' ? tabBtnActive : undefined) }}
        >
          缓动曲线 vs 弹簧物理
        </button>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setMode('stagger');
            replayStagger(staggerDelay);
          }}
          style={{ ...tabBtnBase, ...(mode === 'stagger' ? tabBtnActive : undefined) }}
        >
          交错入场 Stagger
        </button>
      </div>

      {mode === 'curve' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <TrackRow label="linear 机械匀速" sub="中断丢失动量" trackRef={trackRef}>
              <div
                ref={linearPuckRef}
                style={{
                  width: PUCK_SIZE,
                  height: PUCK_SIZE,
                  borderRadius: 6,
                  background: 'var(--ink-muted, #6E6C66)',
                  willChange: 'transform',
                }}
              />
            </TrackRow>
            <TrackRow label="cubic-bezier(0.22, 1, 0.36, 1)" sub="自然减速但无惯性">
              <div
                ref={bezierPuckRef}
                style={{
                  width: PUCK_SIZE,
                  height: PUCK_SIZE,
                  borderRadius: 6,
                  background: 'var(--ink-primary, #141413)',
                  willChange: 'transform',
                }}
              />
            </TrackRow>
            <TrackRow label="解析阻尼弹簧 Spring" sub={dampingInfo.label} accent>
              <div
                ref={springPuckRef}
                style={{
                  width: PUCK_SIZE,
                  height: PUCK_SIZE,
                  borderRadius: '50%',
                  background: 'var(--accent, #C84B31)',
                  willChange: 'transform',
                }}
              />
            </TrackRow>
          </div>

          <div
            style={{
              background: 'var(--bg-subtle, #EFECE4)',
              borderRadius: 8,
              padding: '6px 8px',
              border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
            }}
          >
            <svg viewBox="0 0 320 96" width="100%" height={92} aria-label="弹簧位移与速度曲线">
              <line x1="12" y1="22" x2="308" y2="22" stroke="var(--border-strong, rgba(20,20,19,0.24))" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="12" y1="76" x2="308" y2="76" stroke="var(--border-strong, rgba(20,20,19,0.24))" strokeWidth="1" />
              <line x1="12" y1="76" x2="140" y2="22" stroke="var(--ink-muted, #6E6C66)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.65" />
              <path d={curveData.bezierPath} fill="none" stroke="var(--ink-primary, #141413)" strokeWidth="1.6" opacity="0.65" />
              <path d={curveData.velocityPath} fill="none" stroke="var(--status-good, #1E7A46)" strokeWidth="1.2" strokeDasharray="2 2" opacity="0.7" />
              <path d={curveData.springPath} fill="none" stroke="var(--accent, #C84B31)" strokeWidth="2.4" />
              <circle ref={curveDotRef} cx="12" cy="76" r="4" fill="var(--accent, #C84B31)" />
              <text x="14" y="14" fontSize="9" fill="var(--ink-secondary, #4A4945)" fontFamily="var(--font-mono, monospace)">
                实线=弹簧位移 · 虚绿=速度 v(t) · 灰线=Bezier
              </text>
            </svg>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-secondary, #4A4945)' }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono, monospace)' }}>
                <span>刚度 Stiffness</span>
                <strong>{stiffness}</strong>
              </span>
              <input
                type="range"
                min={60}
                max={420}
                step={10}
                value={stiffness}
                onChange={(e) => {
                  markInteracted();
                  setStiffness(Number(e.target.value));
                }}
                style={{ minHeight: 44, accentColor: 'var(--accent, #C84B31)', cursor: 'pointer' }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-secondary, #4A4945)' }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono, monospace)' }}>
                <span>阻尼 Damping</span>
                <strong>{damping}</strong>
              </span>
              <input
                type="range"
                min={6}
                max={36}
                step={1}
                value={damping}
                onChange={(e) => {
                  markInteracted();
                  setDamping(Number(e.target.value));
                }}
                style={{ minHeight: 44, accentColor: 'var(--accent, #C84B31)', cursor: 'pointer' }}
              />
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleToggleTarget}
              style={{
                minHeight: 44,
                flex: '1 1 160px',
                padding: '0 14px',
                borderRadius: 8,
                border: 'none',
                background: 'var(--accent, #C84B31)',
                color: 'var(--accent-contrast, #FFFFFF)',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {target === 0 ? '触发 / 反向打断 →' : '← 触发 / 反向打断'}
            </button>
            <div
              style={{
                fontSize: 12,
                fontFamily: 'var(--font-mono, monospace)',
                padding: '6px 10px',
                borderRadius: 8,
                background: 'var(--bg-subtle, #EFECE4)',
                color: 'var(--ink-secondary, #4A4945)',
              }}
            >
              v={liveVelocity.toFixed(1)} · 打断 {interruptCount} 次
            </div>
          </div>

          {reducedMotion && (
            <div style={{ fontSize: 12, color: 'var(--ink-muted, #6E6C66)' }}>
              已检测到 prefers-reduced-motion：动效已切换为直接落位。
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {([0, 45, 140] as const).map((preset) => {
              const active = staggerDelay === preset;
              const label = preset === 0 ? '0ms 齐出' : preset === 45 ? '45ms 扫掠' : '140ms 拖沓';
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectStagger(preset)}
                  style={{ ...tabBtnBase, fontSize: 12, ...(active ? tabBtnActive : undefined) }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 10px',
              borderRadius: 8,
              background: 'var(--bg-subtle, #EFECE4)',
              border: `1px solid ${staggerIsSlow ? 'var(--status-bad, #B92B27)' : 'var(--status-good, #1E7A46)'}`,
              fontSize: 12,
              fontFamily: 'var(--font-mono, monospace)',
            }}
          >
            <span style={{ color: 'var(--ink-secondary, #4A4945)' }}>
              总时长 = {STAGGER_COUNT - 1}×{staggerDelay} + {STAGGER_ITEM_MS}
            </span>
            <strong style={{ color: staggerIsSlow ? 'var(--status-bad, #B92B27)' : 'var(--status-good, #1E7A46)' }}>
              {totalStaggerMs}ms {staggerIsSlow ? '拖沓警告' : '达标 ≤600ms'}
            </strong>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {Array.from({ length: STAGGER_COUNT }, (_, idx) => {
              const shown = staggerVisible[idx] ?? false;
              const itemOffset = reducedMotion ? 0 : shown ? 0 : 12;
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--bg-subtle, #EFECE4)',
                    border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
                    opacity: shown ? 1 : 0,
                    transform: `translate3d(0, ${itemOffset}px, 0)`,
                    transition: reducedMotion
                      ? 'opacity 140ms ease'
                      : `opacity ${STAGGER_ITEM_MS}ms ease, transform ${STAGGER_ITEM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>卡片 #{idx + 1}</span>
                  <span style={{ fontSize: 11, fontFamily: 'var(--font-mono, monospace)', color: 'var(--ink-muted, #6E6C66)' }}>
                    +{idx * staggerDelay}ms
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              markInteracted();
              replayStagger(staggerDelay);
            }}
            style={{
              minHeight: 44,
              borderRadius: 8,
              border: '1px solid var(--border-strong, rgba(20, 20, 19, 0.24))',
              background: 'var(--bg-surface, #FFFFFF)',
              color: 'var(--ink-primary, #141413)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            重播交错入场
          </button>
        </div>
      )}
    </div>
  );
}

interface TrackRowProps {
  label: string;
  sub: string;
  accent?: boolean;
  trackRef?: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}

function TrackRow({ label, sub, accent = false, trackRef, children }: TrackRowProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 12 }}>
        <strong style={{ color: accent ? 'var(--accent, #C84B31)' : 'var(--ink-primary, #141413)' }}>{label}</strong>
        <span style={{ color: 'var(--ink-muted, #6E6C66)', fontSize: 11, textAlign: 'right' }}>{sub}</span>
      </div>
      <div
        ref={trackRef}
        style={{
          height: PUCK_SIZE + 8,
          borderRadius: 8,
          padding: 4,
          boxSizing: 'border-box',
          background: 'var(--bg-subtle, #EFECE4)',
          border: `1px solid ${accent ? 'var(--accent, #C84B31)' : 'var(--border-hairline, rgba(20, 20, 19, 0.12))'}`,
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}
