import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type ViewportMode = 'desktop' | 'mobile';
type ConstraintMode = 'safe' | 'unsafe';

const VARS = {
  page: 'var(--bg-page, #F7F5F0)',
  surface: 'var(--bg-surface, #FFFFFF)',
  subtle: 'var(--bg-subtle, #EFECE4)',
  ink: 'var(--ink-primary, #141413)',
  ink2: 'var(--ink-secondary, #4A4945)',
  muted: 'var(--ink-muted, #6E6C66)',
  accent: 'var(--accent, #C84B31)',
  accentContrast: 'var(--accent-contrast, #FFFFFF)',
  accentSoft: 'var(--accent-soft, rgba(200, 75, 49, 0.12))',
  hairline: 'var(--border-hairline, rgba(20, 20, 19, 0.12))',
  strong: 'var(--border-strong, rgba(20, 20, 19, 0.24))',
  good: 'var(--status-good, #1E7A46)',
  bad: 'var(--status-bad, #B92B27)',
  sans: 'var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif)',
  mono: 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)',
} as const;

type RatioVerdict =
  | { readonly kind: 'good'; readonly label: string }
  | { readonly kind: 'mid'; readonly label: string }
  | { readonly kind: 'bad'; readonly label: string };

function evaluateRatio(ratio: number): RatioVerdict {
  if (ratio >= 2.0) {
    return { kind: 'good', label: '视觉层级清晰' };
  }
  if (ratio < 1.6) {
    return { kind: 'bad', label: '字号扁平无主次' };
  }
  return { kind: 'mid', label: '层级偏弱，建议 ≥ 2.0×' };
}

function getButtonStyle(active: boolean): CSSProperties {
  return {
    minHeight: 44,
    padding: '0 10px',
    borderRadius: 6,
    border: `1px solid ${active ? VARS.accent : VARS.hairline}`,
    background: active ? VARS.accent : VARS.subtle,
    color: active ? VARS.accentContrast : VARS.ink,
    fontFamily: VARS.sans,
    fontSize: 12,
    fontWeight: active ? 600 : 500,
    cursor: 'pointer',
    boxSizing: 'border-box',
    flex: '1 1 0',
    minWidth: 0,
    lineHeight: 1.25,
  };
}

export function TypeScaleLab({ focusAspect, onInteracted }: DemoProps) {
  const [ratio, setRatio] = useState<number>(2.2);
  const [bodySize, setBodySize] = useState<number>(15);
  const [viewportMode, setViewportMode] = useState<ViewportMode>(
    focusAspect === 'mobile-overflow' ? 'mobile' : 'desktop'
  );
  const [constraintMode, setConstraintMode] = useState<ConstraintMode>(
    focusAspect === 'mobile-overflow' ? 'unsafe' : 'safe'
  );
  const [overflowPx, setOverflowPx] = useState<number>(0);

  const interactedRef = useRef(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const ratioInputId = useId();
  const bodyInputId = useId();

  useEffect(() => {
    if (focusAspect === 'mobile-overflow') {
      setViewportMode('mobile');
      setConstraintMode('unsafe');
    }
  }, [focusAspect]);

  const markInteracted = () => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  };

  const heroPx = Math.round(bodySize * ratio);
  const previewHeroPx =
    constraintMode === 'safe'
      ? Math.max(bodySize * 1.35, Math.min(heroPx, viewportMode === 'mobile' ? 30 : 42))
      : heroPx;
  const verdict = evaluateRatio(ratio);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const diff = Math.ceil(el.scrollWidth - el.clientWidth);
      setOverflowPx(diff > 1 ? diff : 0);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewportMode, constraintMode, heroPx, bodySize]);

  const isOverflowing = overflowPx > 0;
  const verdictColor =
    verdict.kind === 'good'
      ? VARS.good
      : verdict.kind === 'bad'
        ? VARS.bad
        : VARS.ink;
  const verdictBorder =
    verdict.kind === 'good'
      ? VARS.good
      : verdict.kind === 'bad'
        ? VARS.bad
        : VARS.accent;

  return (
    <div
      style={{
        fontFamily: VARS.sans,
        color: VARS.ink,
        background: VARS.surface,
        border: `1px solid ${VARS.hairline}`,
        borderRadius: 10,
        padding: 16,
        boxSizing: 'border-box',
        width: '100%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      {/* Dual Diagnosis Readouts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(136px, 1fr))',
          gap: 8,
        }}
      >
        <div
          role="status"
          aria-live="polite"
          style={{
            border: `1.5px solid ${verdictBorder}`,
            background: VARS.page,
            borderRadius: 8,
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              fontWeight: 700,
              color: verdictColor,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {ratio.toFixed(1)}× ({heroPx}/{bodySize}px)
          </span>
          <span style={{ fontSize: 12, fontWeight: 600, color: verdictColor }}>
            {verdict.kind === 'good' ? '● ' : verdict.kind === 'bad' ? '▲ ' : '◐ '}
            {verdict.label}
          </span>
        </div>

        <div
          role="status"
          aria-live="polite"
          style={{
            border: `1.5px solid ${isOverflowing ? VARS.bad : VARS.good}`,
            background: VARS.page,
            borderRadius: 8,
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              fontWeight: 700,
              color: isOverflowing ? VARS.bad : VARS.good,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isOverflowing ? `溢出 +${overflowPx}px` : 'scrollWidth ≤ 容器'}
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: isOverflowing ? VARS.bad : VARS.good,
            }}
          >
            {isOverflowing ? '▲ 横向撑破视口' : '● 零横向溢出'}
          </span>
        </div>
      </div>

      {/* Viewport & Constraint Toggles */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          role="group"
          aria-label="视口宽度模拟"
          style={{ display: 'flex', gap: 8, width: '100%' }}
        >
          <button
            type="button"
            aria-pressed={viewportMode === 'desktop'}
            onClick={() => {
              markInteracted();
              setViewportMode('desktop');
            }}
            style={getButtonStyle(viewportMode === 'desktop')}
          >
            桌面宽屏
          </button>
          <button
            type="button"
            aria-pressed={viewportMode === 'mobile'}
            onClick={() => {
              markInteracted();
              setViewportMode('mobile');
            }}
            style={getButtonStyle(viewportMode === 'mobile')}
          >
            390px 窄屏模拟
          </button>
        </div>

        <div
          role="group"
          aria-label="容器约束方式"
          style={{ display: 'flex', gap: 8, width: '100%' }}
        >
          <button
            type="button"
            aria-pressed={constraintMode === 'safe'}
            onClick={() => {
              markInteracted();
              setConstraintMode('safe');
            }}
            style={getButtonStyle(constraintMode === 'safe')}
          >
            安全约束 (min-width: 0 + clamp)
          </button>
          <button
            type="button"
            aria-pressed={constraintMode === 'unsafe'}
            onClick={() => {
              markInteracted();
              setConstraintMode('unsafe');
            }}
            style={getButtonStyle(constraintMode === 'unsafe')}
          >
            失控写死宽度
          </button>
        </div>
      </div>

      {/* Sliders */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minHeight: 44,
            justifyContent: 'center',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <label htmlFor={ratioInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              主标题 / 正文字号比
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: verdictColor,
              }}
            >
              {ratio.toFixed(1)}×
            </span>
          </div>
          <input
            id={ratioInputId}
            type="range"
            min={1.2}
            max={3.2}
            step={0.1}
            value={ratio}
            onChange={(e) => {
              markInteracted();
              setRatio(Number(e.target.value));
            }}
            style={{
              width: '100%',
              height: 28,
              accentColor: VARS.accent,
              cursor: 'pointer',
              margin: 0,
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minHeight: 44,
            justifyContent: 'center',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <label htmlFor={bodyInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              正文字号 body
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: VARS.ink2,
              }}
            >
              {bodySize}px
            </span>
          </div>
          <input
            id={bodyInputId}
            type="range"
            min={14}
            max={18}
            step={1}
            value={bodySize}
            onChange={(e) => {
              markInteracted();
              setBodySize(Number(e.target.value));
            }}
            style={{
              width: '100%',
              height: 28,
              accentColor: VARS.accent,
              cursor: 'pointer',
              margin: 0,
            }}
          />
        </div>
      </div>

      {/* Simulated Viewport Frame */}
      <div
        style={{
          background: VARS.subtle,
          border: `1px solid ${VARS.hairline}`,
          borderRadius: 8,
          padding: 10,
          boxSizing: 'border-box',
          width: '100%',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            color: VARS.muted,
            fontFamily: VARS.mono,
          }}
        >
          <span>{viewportMode === 'mobile' ? '视口：390px 窄屏框' : '视口：桌面自适应'}</span>
          <span>{constraintMode === 'safe' ? 'clamp + min-width: 0' : 'width: 360px / nowrap'}</span>
        </div>

        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: viewportMode === 'mobile' ? 276 : '100%',
            border: `1.5px solid ${isOverflowing ? VARS.bad : VARS.strong}`,
            borderRadius: viewportMode === 'mobile' ? 14 : 6,
            background: VARS.surface,
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <div
            ref={viewportRef}
            style={{
              width: '100%',
              overflowX: 'hidden',
              padding: 14,
              boxSizing: 'border-box',
              display: 'grid',
              gridTemplateColumns:
                constraintMode === 'safe'
                  ? 'minmax(0, 1fr)'
                  : '360px',
              gap: 10,
            }}
          >
            <div
              style={{
                minWidth: constraintMode === 'safe' ? 0 : 340,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  fontSize: previewHeroPx,
                  fontWeight: 800,
                  lineHeight: 1.15,
                  letterSpacing: '-0.02em',
                  color: VARS.ink,
                  whiteSpace: constraintMode === 'unsafe' ? 'nowrap' : 'normal',
                  overflowWrap: 'anywhere',
                }}
              >
                字号层级决定扫读效率
              </div>
              <div
                style={{
                  fontSize: bodySize,
                  lineHeight: 1.55,
                  color: VARS.ink2,
                  whiteSpace: constraintMode === 'unsafe' ? 'nowrap' : 'normal',
                  overflowWrap: 'anywhere',
                }}
              >
                主标题与正文保持 ≥ 2.0× 字号差，移动端配合 clamp() 与 min-width: 0。
              </div>
              <div
                style={{
                  fontFamily: VARS.mono,
                  fontSize: 12,
                  color: VARS.accent,
                  background: VARS.accentSoft,
                  borderRadius: 4,
                  padding: '4px 8px',
                  alignSelf: 'flex-start',
                  maxWidth: constraintMode === 'safe' ? '100%' : 'none',
                  overflowWrap: 'anywhere',
                  whiteSpace: constraintMode === 'unsafe' ? 'nowrap' : 'normal',
                }}
              >
                {constraintMode === 'safe'
                  ? `font-size: clamp(20px, 5vw, ${heroPx}px); min-width: 0;`
                  : `width: 360px; font-size: ${heroPx}px; white-space: nowrap;`}
              </div>
            </div>
          </div>

          {isOverflowing && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                width: 10,
                background:
                  'repeating-linear-gradient(135deg, rgba(185,43,39,0.85) 0 4px, rgba(185,43,39,0.22) 4px 8px)',
                borderLeft: `1.5px solid ${VARS.bad}`,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
