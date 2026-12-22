import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type LayoutMode = 'grid' | 'bento';

interface CardSpec {
  readonly id: string;
  readonly tag: string;
  readonly title: string;
  readonly body: string;
  readonly accent: boolean;
}

const CARDS: readonly CardSpec[] = [
  {
    id: 'c1',
    tag: '01',
    title: '视觉重心',
    body: '先让主角卡片占更大面积，视线无需扫描。',
    accent: true,
  },
  {
    id: 'c2',
    tag: '02',
    title: '内距分组',
    body: '标题与正文贴近，归属同一块。',
    accent: false,
  },
  {
    id: 'c3',
    tag: '03',
    title: '外距留白',
    body: '留白越大，边界越清晰。',
    accent: false,
  },
  {
    id: 'c4',
    tag: '04',
    title: '节奏一致',
    body: '外间距大于内边距，页面才呼吸。',
    accent: false,
  },
];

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

type DiagnosisState =
  | { readonly kind: 'good'; readonly title: string; readonly detail: string }
  | { readonly kind: 'bad'; readonly title: string; readonly detail: string }
  | { readonly kind: 'tight'; readonly title: string; readonly detail: string };

function diagnoseProximity(padding: number, gap: number): DiagnosisState {
  if (padding >= gap) {
    return {
      kind: 'bad',
      title: '卡片粘连警告',
      detail: '内边距 ≥ 外间距，大脑把不同卡片混成一团',
    };
  }
  if (gap >= 32) {
    return {
      kind: 'good',
      title: '分组清晰，呼吸感达标',
      detail: `外间距 ${gap}px > 内边距 ${padding}px，符合格式塔接近性`,
    };
  }
  return {
    kind: 'tight',
    title: '已分组，但呼吸感偏紧',
    detail: `内边距 < 外间距成立，建议将外间距拉到 ≥ 32px（当前 ${gap}px）`,
  };
}

function getButtonStyle(active: boolean): CSSProperties {
  return {
    minHeight: 44,
    padding: '0 12px',
    borderRadius: 6,
    border: `1px solid ${active ? VARS.accent : VARS.hairline}`,
    background: active ? VARS.accent : VARS.subtle,
    color: active ? VARS.accentContrast : VARS.ink,
    fontFamily: VARS.sans,
    fontSize: 13,
    fontWeight: active ? 600 : 500,
    cursor: 'pointer',
    boxSizing: 'border-box',
    flex: '1 1 130px',
    minWidth: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };
}

export function GestaltLab({ focusAspect, onInteracted }: DemoProps) {
  const [padding, setPadding] = useState<number>(16);
  const [gap, setGap] = useState<number>(36);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(
    focusAspect === 'bento' ? 'bento' : 'grid'
  );
  const interactedRef = useRef(false);
  const paddingInputId = useId();
  const gapInputId = useId();

  useEffect(() => {
    if (focusAspect === 'bento') {
      setLayoutMode('bento');
    }
  }, [focusAspect]);

  const markInteracted = () => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  };

  const isRhythmFocus = focusAspect === 'rhythm';
  const diagnosis = diagnoseProximity(padding, gap);
  const statusColor =
    diagnosis.kind === 'good'
      ? VARS.good
      : diagnosis.kind === 'bad'
        ? VARS.bad
        : VARS.ink;
  const statusBorder =
    diagnosis.kind === 'good'
      ? VARS.good
      : diagnosis.kind === 'bad'
        ? VARS.bad
        : VARS.accent;

  const gapToPadRatio = padding > 0 ? gap / padding : 0;
  const clampedRatioBar = Math.min(100, Math.round((gap / (gap + padding)) * 100));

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
      {/* Diagnosis Banner */}
      <div
        role="status"
        aria-live="polite"
        style={{
          border: `1.5px solid ${statusBorder}`,
          background: VARS.page,
          borderRadius: 8,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: statusColor,
            }}
          >
            {diagnosis.kind === 'good' ? '● ' : diagnosis.kind === 'bad' ? '▲ ' : '◐ '}
            {diagnosis.title}
          </span>
          <span
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              color: VARS.ink2,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            gap/pad = {gapToPadRatio.toFixed(2)}×
          </span>
        </div>
        <div style={{ fontSize: 12, color: VARS.ink2, lineHeight: 1.45 }}>
          {diagnosis.detail}
        </div>
      </div>

      {/* Mode Toggle + Quick Presets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          role="group"
          aria-label="布局模式切换"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }}
        >
          <button
            type="button"
            aria-pressed={layoutMode === 'grid'}
            onClick={() => {
              markInteracted();
              setLayoutMode('grid');
            }}
            style={getButtonStyle(layoutMode === 'grid')}
          >
            标准网格
          </button>
          <button
            type="button"
            aria-pressed={layoutMode === 'bento'}
            onClick={() => {
              markInteracted();
              setLayoutMode('bento');
            }}
            style={getButtonStyle(layoutMode === 'bento')}
          >
            Bento 大小主次
          </button>
        </div>

        <div
          role="group"
          aria-label="快捷对照预设"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }}
        >
          <button
            type="button"
            aria-pressed={padding >= gap}
            onClick={() => {
              markInteracted();
              setPadding(28);
              setGap(8);
            }}
            style={{
              ...getButtonStyle(false),
              borderColor: padding >= gap ? VARS.bad : VARS.hairline,
              color: padding >= gap ? VARS.bad : VARS.ink2,
            }}
          >
            粘连反例 (28/8)
          </button>
          <button
            type="button"
            aria-pressed={padding < gap && gap >= 32}
            onClick={() => {
              markInteracted();
              setPadding(16);
              setGap(36);
            }}
            style={{
              ...getButtonStyle(false),
              borderColor: padding < gap && gap >= 32 ? VARS.good : VARS.hairline,
              color: padding < gap && gap >= 32 ? VARS.good : VARS.ink2,
            }}
          >
            呼吸达标 (16/36)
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: VARS.ink2,
            }}
          >
            <label htmlFor={paddingInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              卡片内边距 padding
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: padding >= gap ? VARS.bad : VARS.ink,
              }}
            >
              {padding}px
            </span>
          </div>
          <input
            id={paddingInputId}
            type="range"
            min={8}
            max={36}
            step={1}
            value={padding}
            onChange={(e) => {
              markInteracted();
              setPadding(Number(e.target.value));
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: VARS.ink2,
            }}
          >
            <label htmlFor={gapInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              网格外间距 gap
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: gap >= 32 && padding < gap ? VARS.good : VARS.ink,
              }}
            >
              {gap}px
            </span>
          </div>
          <input
            id={gapInputId}
            type="range"
            min={4}
            max={48}
            step={1}
            value={gap}
            onChange={(e) => {
              markInteracted();
              setGap(Number(e.target.value));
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

      {/* Whitespace rhythm bar (highlighted when focusAspect === 'rhythm') */}
      <div
        style={{
          padding: 10,
          borderRadius: 8,
          background: isRhythmFocus ? VARS.accentSoft : VARS.page,
          border: `1px solid ${isRhythmFocus ? VARS.accent : VARS.hairline}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            color: VARS.ink,
            fontVariantNumeric: 'tabular-nums',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontWeight: isRhythmFocus ? 700 : 500 }}>
            {isRhythmFocus ? '★ 留白节奏聚焦 · ' : ''}外距占比 {clampedRatioBar}%
          </span>
          <span style={{ fontFamily: VARS.mono, color: VARS.ink2 }}>
            外 {gap} / 内 {padding} px
          </span>
        </div>
        <div
          aria-hidden="true"
          style={{
            height: 8,
            borderRadius: 999,
            overflow: 'hidden',
            display: 'flex',
            background: VARS.subtle,
            border: `1px solid ${VARS.hairline}`,
          }}
        >
          <div
            style={{
              width: `${clampedRatioBar}%`,
              background: padding < gap ? VARS.good : VARS.bad,
            }}
          />
          <div
            style={{
              flex: 1,
              background: VARS.strong,
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            color: VARS.muted,
          }}
        >
          <span>组间留白 gap</span>
          <span>组内边距 padding</span>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div
        style={{
          background: isRhythmFocus ? VARS.accentSoft : VARS.subtle,
          border: `1px dashed ${isRhythmFocus ? VARS.accent : VARS.strong}`,
          borderRadius: 8,
          padding: 12,
          boxSizing: 'border-box',
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap,
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {CARDS.map((card, idx) => {
            const isBentoWide = layoutMode === 'bento' && (idx === 0 || idx === 3);
            return (
              <div
                key={card.id}
                style={{
                  gridColumn: isBentoWide ? '1 / -1' : undefined,
                  padding,
                  background: VARS.surface,
                  border: `1px solid ${card.accent && layoutMode === 'bento' ? VARS.accent : VARS.hairline}`,
                  borderRadius: layoutMode === 'bento' ? 12 : 6,
                  boxSizing: 'border-box',
                  minWidth: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontFamily: VARS.mono,
                      fontSize: 12,
                      fontWeight: 700,
                      color:
                        card.accent && layoutMode === 'bento'
                          ? VARS.accent
                          : VARS.muted,
                      flexShrink: 0,
                    }}
                  >
                    {card.tag}
                  </span>
                  <span
                    style={{
                      fontSize: isBentoWide && idx === 0 ? 15 : 13,
                      fontWeight: 700,
                      color: VARS.ink,
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {card.title}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: VARS.ink2,
                    lineHeight: 1.4,
                    minWidth: 0,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {card.body}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
