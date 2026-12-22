import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type ClsMode = 'bad' | 'good';
type LoadPhase = 'loading' | 'loaded';
type ClickOutcome = { kind: 'none' } | { kind: 'confirmed' } | { kind: 'misclick' };

const LOAD_DELAY_MS = 900;

const wrapperStyle: CSSProperties = {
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

const modeBtnBase: CSSProperties = {
  minHeight: 44,
  flex: 1,
  padding: '6px 8px',
  borderRadius: 8,
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  lineHeight: 1.25,
  border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
  background: 'var(--bg-subtle, #EFECE4)',
  color: 'var(--ink-secondary, #4A4945)',
};

export function ZeroClsLab({ onInteracted }: DemoProps) {
  const interactedRef = useRef(false);
  const timerRef = useRef<number>(0);
  const shiftedAtRef = useRef<number>(0);

  const [mode, setMode] = useState<ClsMode>('bad');
  const [phase, setPhase] = useState<LoadPhase>('loading');
  const [outcome, setOutcome] = useState<ClickOutcome>({ kind: 'none' });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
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
    const onChange = (event: MediaQueryListEvent): void => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const markInteracted = useCallback(() => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  }, [onInteracted]);

  const startLoad = useCallback((nextMode: ClsMode) => {
    if (timerRef.current !== 0) {
      window.clearTimeout(timerRef.current);
      timerRef.current = 0;
    }
    setPhase('loading');
    setOutcome({ kind: 'none' });
    shiftedAtRef.current = 0;

    timerRef.current = window.setTimeout(() => {
      timerRef.current = 0;
      setPhase('loaded');
      if (nextMode === 'bad') {
        shiftedAtRef.current = performance.now();
      }
    }, LOAD_DELAY_MS);
  }, []);

  useEffect(() => {
    startLoad(mode);
    return () => {
      if (timerRef.current !== 0) {
        window.clearTimeout(timerRef.current);
        timerRef.current = 0;
      }
    };
  }, [mode, startLoad]);

  const handleModeChange = (nextMode: ClsMode): void => {
    markInteracted();
    if (nextMode === mode) {
      startLoad(nextMode);
      return;
    }
    setMode(nextMode);
  };

  const handleConfirmClick = (): void => {
    markInteracted();
    const justShifted = mode === 'bad' && phase === 'loaded' && performance.now() - shiftedAtRef.current < 900;
    if (justShifted) {
      setOutcome({ kind: 'misclick' });
      return;
    }
    setOutcome({ kind: 'confirmed' });
  };

  const handleCancelTrap = (): void => {
    markInteracted();
    setOutcome({ kind: 'misclick' });
  };

  const clsValue = mode === 'bad' && phase === 'loaded' ? 0.284 : 0;
  const clsBad = clsValue > 0.1;

  return (
    <div style={wrapperStyle}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button
          type="button"
          onClick={() => handleModeChange('bad')}
          style={{
            ...modeBtnBase,
            ...(mode === 'bad'
              ? {
                  background: 'var(--status-bad, #B92B27)',
                  color: '#FFFFFF',
                  borderColor: 'var(--status-bad, #B92B27)',
                }
              : undefined),
          }}
        >
          ❌ 无占位塌陷 (CLS &gt; 0.25)
        </button>
        <button
          type="button"
          onClick={() => handleModeChange('good')}
          style={{
            ...modeBtnBase,
            ...(mode === 'good'
              ? {
                  background: 'var(--status-good, #1E7A46)',
                  color: '#FFFFFF',
                  borderColor: 'var(--status-good, #1E7A46)',
                }
              : undefined),
          }}
        >
          ✅ 固定占位骨架 (CLS = 0.000)
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 10px',
          borderRadius: 8,
          marginBottom: 10,
          background: 'var(--bg-subtle, #EFECE4)',
          border: `1px solid ${clsBad ? 'var(--status-bad, #B92B27)' : 'var(--status-good, #1E7A46)'}`,
          fontSize: 12,
          fontFamily: 'var(--font-mono, monospace)',
        }}
      >
        <span style={{ color: 'var(--ink-secondary, #4A4945)' }}>
          {phase === 'loading' ? '异步横幅加载中 (0.9s)…' : mode === 'bad' ? '横幅撑开页面 · 按钮下坠' : '骨架等比替换 · 零抖动'}
        </span>
        <strong style={{ color: clsBad ? 'var(--status-bad, #B92B27)' : 'var(--status-good, #1E7A46)' }}>
          {clsValue.toFixed(3)} {clsBad ? '严重抖动' : '达标'}
        </strong>
      </div>

      <div
        style={{
          position: 'relative',
          padding: 12,
          borderRadius: 10,
          background: 'var(--bg-page, #F7F5F0)',
          border: '1px solid var(--border-hairline, rgba(20, 20, 19, 0.12))',
          minHeight: 222,
          boxSizing: 'border-box',
        }}
      >
        {mode === 'bad' ? (
          phase === 'loaded' ? (
            <BannerCard visible reducedMotion={reducedMotion} instant />
          ) : null
        ) : (
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16 / 6',
              borderRadius: 8,
              overflow: 'hidden',
              marginBottom: 10,
              background: 'var(--bg-subtle, #EFECE4)',
            }}
          >
            <SkeletonBanner active={phase === 'loading'} reducedMotion={reducedMotion} />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                opacity: phase === 'loaded' ? 1 : 0,
                transition: reducedMotion ? 'none' : 'opacity 320ms ease',
                pointerEvents: phase === 'loaded' ? 'auto' : 'none',
              }}
            >
              <BannerCard visible reducedMotion={reducedMotion} fill />
            </div>
          </div>
        )}

        <div
          style={{
            borderTop: '1px dashed var(--border-strong, rgba(20, 20, 19, 0.24))',
            paddingTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span style={{ fontWeight: 600 }}>订单总额：¥128.00</span>
            <span style={{ color: 'var(--ink-muted, #6E6C66)', fontSize: 11 }}>
              {mode === 'bad' && phase === 'loaded' ? '↓ 按钮位置突变' : '准备点击下方按钮'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={handleConfirmClick}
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
              立即确认
            </button>
            <button
              type="button"
              onClick={handleCancelTrap}
              style={{
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 8,
                border: '1px solid var(--border-strong, rgba(20, 20, 19, 0.24))',
                background: 'var(--bg-surface, #FFFFFF)',
                color: 'var(--ink-secondary, #4A4945)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              误点区
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => {
            markInteracted();
            startLoad(mode);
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
          重新模拟加载
        </button>

        <span
          style={{
            fontSize: 12,
            color:
              outcome.kind === 'misclick'
                ? 'var(--status-bad, #B92B27)'
                : outcome.kind === 'confirmed'
                  ? 'var(--status-good, #1E7A46)'
                  : 'var(--ink-muted, #6E6C66)',
            fontWeight: outcome.kind === 'none' ? 400 : 600,
          }}
        >
          {outcome.kind === 'misclick'
            ? '⚠️ 触发误点！横幅突然撑开顶走了按钮'
            : outcome.kind === 'confirmed'
              ? '✓ 精准点击确认，未受布局偏移影响'
              : '提示：点“重新模拟加载”并在 0.9s 前尝试点击按钮'}
        </span>
      </div>
    </div>
  );
}

function SkeletonBanner({ active, reducedMotion }: { active: boolean; reducedMotion: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 8,
        background: 'var(--bg-subtle, #EFECE4)',
        opacity: active ? 1 : 0,
        transition: reducedMotion ? 'none' : 'opacity 220ms ease',
      }}
      aria-hidden="true"
    >
      <div
        style={{
          height: 12,
          width: '48%',
          borderRadius: 4,
          background: 'var(--border-strong, rgba(20, 20, 19, 0.24))',
          opacity: 0.55,
        }}
      />
      <div
        style={{
          height: 10,
          width: '80%',
          borderRadius: 4,
          background: 'var(--border-strong, rgba(20, 20, 19, 0.24))',
          opacity: 0.35,
        }}
      />
      <div
        style={{
          height: 10,
          width: '32%',
          borderRadius: 4,
          background: 'var(--border-strong, rgba(20, 20, 19, 0.24))',
          opacity: 0.45,
        }}
      />
    </div>
  );
}

function BannerCard({
  visible,
  reducedMotion,
  instant = false,
  fill = false,
}: {
  visible: boolean;
  reducedMotion: boolean;
  instant?: boolean;
  fill?: boolean;
}) {
  if (!visible) return null;
  return (
    <div
      style={{
        width: '100%',
        height: fill ? '100%' : undefined,
        aspectRatio: fill ? undefined : '16 / 6',
        marginBottom: fill ? 0 : 10,
        borderRadius: 8,
        padding: '12px 14px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 4,
        background: 'var(--accent-soft, rgba(200, 75, 49, 0.12))',
        border: '1px solid var(--accent, #C84B31)',
        transition: instant || reducedMotion ? 'none' : 'opacity 300ms ease',
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent, #C84B31)' }}>
        限时活动横幅已加载
      </div>
      <div style={{ fontSize: 12, color: 'var(--ink-secondary, #4A4945)' }}>
        {instant ? '未预留 aspect-ratio，直接把下方按钮顶飞！' : '提前锁定 aspect-ratio: 16 / 6，原位淡入零抖动。'}
      </div>
    </div>
  );
}
