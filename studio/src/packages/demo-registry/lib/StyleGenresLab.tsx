import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type GenreId = 'editorial' | 'swiss' | 'bento';
type AspectTab = 'palette' | 'radius' | 'elevation';

interface GenreSpec {
  readonly id: GenreId;
  readonly label: string;
  readonly shortLabel: string;
  readonly fontHeading: string;
  readonly fontBody: string;
  readonly color60: { readonly hex: string; readonly name: string };
  readonly color30: { readonly hex: string; readonly name: string };
  readonly color10: { readonly hex: string; readonly name: string };
  readonly inkOn60: string;
  readonly mutedOn60: string;
  readonly inkOn30: string;
  readonly inkOn10: string;
  readonly hairline: string;
  readonly outerRadius: number;
  readonly innerRadius: number;
  readonly pad: number;
  readonly headingText: string;
  readonly bodyText: string;
  readonly badgeText: string;
}

const GENRES: Readonly<Record<GenreId, GenreSpec>> = {
  editorial: {
    id: 'editorial',
    label: 'Editorial 暖纸刊物',
    shortLabel: '暖纸刊物',
    fontHeading: 'Georgia, "Songti SC", "STSong", "Noto Serif SC", serif',
    fontBody: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    color60: { hex: '#F7F5F0', name: '暖纸底' },
    color30: { hex: '#E9E4D8', name: '副版面' },
    color10: { hex: '#C84B31', name: '陶土红' },
    inkOn60: '#141413',
    mutedOn60: '#55524B',
    inkOn30: '#1F1D1A',
    inkOn10: '#FFFFFF',
    hairline: 'rgba(20, 20, 19, 0.16)',
    outerRadius: 2,
    innerRadius: 2,
    pad: 14,
    headingText: '排版的克制与温度',
    bodyText: '衬线标题配合 60/30/10 暖纸色阶，2px 锐角细线框出杂志秩序。',
    badgeText: 'ISSUE 04',
  },
  swiss: {
    id: 'swiss',
    label: 'Swiss 精密暗色',
    shortLabel: '精密暗色',
    fontHeading: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontBody: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    color60: { hex: '#0E0F12', name: '深炭底' },
    color30: { hex: '#181B22', name: '仪器面' },
    color10: { hex: '#E5A93C', name: '琥珀金' },
    inkOn60: '#F4F4F5',
    mutedOn60: '#A1A1AA',
    inkOn30: '#E4E4E7',
    inkOn10: '#111214',
    hairline: 'rgba(244, 244, 245, 0.16)',
    outerRadius: 4,
    innerRadius: 2,
    pad: 14,
    headingText: 'SYSTEM 09 // 98.4%',
    bodyText: '等宽数据对齐、1px 色调细线边框与 10% 琥珀焦点，零多余投影。',
    badgeText: 'PRECISION',
  },
  bento: {
    id: 'bento',
    label: 'Bento 柔和胶囊',
    shortLabel: '柔和胶囊',
    fontHeading: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    fontBody: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    color60: { hex: '#F3F5F8', name: '雾白底' },
    color30: { hex: '#E2E7F0', name: '浅蓝面' },
    color10: { hex: '#2852C9', name: '钴蓝强调' },
    inkOn60: '#131720',
    mutedOn60: '#4E5666',
    inkOn30: '#1B2230',
    inkOn10: '#FFFFFF',
    hairline: 'rgba(19, 23, 32, 0.1)',
    outerRadius: 20,
    innerRadius: 10,
    pad: 10,
    headingText: '同心圆角模块卡',
    bodyText: '外圆角 20px、内边距 10px、内圆角 10px，拐角厚薄处处均匀。',
    badgeText: 'MODULE',
  },
};

const GENRE_ORDER: readonly GenreId[] = ['editorial', 'swiss', 'bento'];

const VARS = {
  page: 'var(--bg-page, #F7F5F0)',
  surface: 'var(--bg-surface, #FFFFFF)',
  subtle: 'var(--bg-subtle, #EFECE4)',
  ink: 'var(--ink-primary, #141413)',
  ink2: 'var(--ink-secondary, #4A4945)',
  muted: 'var(--ink-muted, #6E6C66)',
  accent: 'var(--accent, #C84B31)',
  accentContrast: 'var(--accent-contrast, #FFFFFF)',
  hairline: 'var(--border-hairline, rgba(20, 20, 19, 0.12))',
  good: 'var(--status-good, #1E7A46)',
  bad: 'var(--status-bad, #B92B27)',
  sans: 'var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif)',
  mono: 'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)',
} as const;

function resolveInitialAspect(focusAspect?: string): AspectTab {
  if (focusAspect === 'radius') return 'radius';
  if (focusAspect === 'elevation') return 'elevation';
  return 'palette';
}

function getButtonStyle(active: boolean): CSSProperties {
  return {
    minHeight: 44,
    padding: '0 8px',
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
    lineHeight: 1.2,
  };
}

export function StyleGenresLab({ focusAspect, onInteracted }: DemoProps) {
  const [genreId, setGenreId] = useState<GenreId>(
    focusAspect === 'radius'
      ? 'bento'
      : focusAspect === 'elevation'
        ? 'swiss'
        : 'editorial'
  );
  const [aspectTab, setAspectTab] = useState<AspectTab>(() =>
    resolveInitialAspect(focusAspect)
  );
  const [badPalette, setBadPalette] = useState<boolean>(false);
  const [badRadius, setBadRadius] = useState<boolean>(false);
  const [badElevation, setBadElevation] = useState<boolean>(false);

  const interactedRef = useRef(false);
  const panelId = useId();

  useEffect(() => {
    if (focusAspect === 'palette' || focusAspect === 'radius' || focusAspect === 'elevation') {
      setAspectTab(focusAspect);
      if (focusAspect === 'radius') setGenreId('bento');
      if (focusAspect === 'elevation') setGenreId('swiss');
    }
  }, [focusAspect]);

  const markInteracted = () => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  };

  const genre = GENRES[genreId];
  const computedInnerRadius = badRadius
    ? genre.outerRadius
    : Math.max(2, genre.outerRadius - genre.pad);

  const cardBg = badPalette ? '#FFF494' : genre.color60.hex;
  const subBg = badPalette ? '#6CF0C2' : genre.color30.hex;
  const btnBg = badPalette ? '#D900FF' : genre.color10.hex;
  const btnInk = badPalette ? '#FFFFFF' : genre.inkOn10;
  const cardInk = badPalette ? '#1133FF' : genre.inkOn60;
  const cardMuted = badPalette ? '#B51700' : genre.mutedOn60;
  const subInk = badPalette ? '#550088' : genre.inkOn30;
  const cardShadow = badElevation
    ? '0 22px 42px rgba(0, 0, 0, 0.45), 0 8px 16px rgba(0, 0, 0, 0.32)'
    : 'none';
  const cardBorder = badElevation
    ? '1px solid transparent'
    : `1px solid ${genre.hairline}`;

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
      {/* Genre Switcher */}
      <div
        role="group"
        aria-label="切换视觉流派"
        style={{ display: 'flex', gap: 6, width: '100%' }}
      >
        {GENRE_ORDER.map((id) => {
          const item = GENRES[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={genreId === id}
              onClick={() => {
                markInteracted();
                setGenreId(id);
              }}
              style={getButtonStyle(genreId === id)}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Live Preview Card */}
      <div
        style={{
          background: VARS.subtle,
          borderRadius: 10,
          padding: badElevation ? 20 : 12,
          border: `1px solid ${VARS.hairline}`,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            background: cardBg,
            color: cardInk,
            border: cardBorder,
            boxShadow: cardShadow,
            borderRadius: genre.outerRadius,
            padding: genre.pad,
            fontFamily: genre.fontBody,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                fontFamily: VARS.mono,
                fontSize: 12,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: badRadius ? genre.outerRadius : Math.max(2, computedInnerRadius - 2),
                background: badPalette ? '#FF5252' : subBg,
                color: badPalette ? '#FFFFFF' : subInk,
              }}
            >
              {genre.badgeText}
            </span>
            <span
              style={{
                fontFamily: VARS.mono,
                fontSize: 12,
                color: cardMuted,
              }}
            >
              {genre.label}
            </span>
          </div>

          <div
            style={{
              fontFamily: genre.fontHeading,
              fontSize: 18,
              fontWeight: 700,
              lineHeight: 1.25,
              color: cardInk,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {genre.headingText}
          </div>

          <div
            style={{
              fontSize: 13,
              lineHeight: 1.5,
              color: cardMuted,
            }}
          >
            {genre.bodyText}
          </div>

          <div
            style={{
              background: subBg,
              color: subInk,
              borderRadius: computedInnerRadius,
              border: `1px solid ${genre.hairline}`,
              padding: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              {aspectTab === 'radius'
                ? `外 ${genre.outerRadius} / 内 ${computedInnerRadius} px`
                : aspectTab === 'elevation'
                  ? badElevation
                    ? '重投影脏灰层'
                    : '1px 色调细边'
                  : badPalette
                    ? '高饱和失衡配色'
                    : '60 / 30 / 10 配比'}
            </span>
            <span
              style={{
                background: btnBg,
                color: btnInk,
                padding: '6px 12px',
                borderRadius: Math.max(2, computedInnerRadius - 2),
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              主操作
            </span>
          </div>
        </div>
      </div>

      {/* Aspect Sub-panel Tabs */}
      <div
        role="tablist"
        aria-label="解剖维度"
        style={{ display: 'flex', gap: 6, width: '100%' }}
      >
        {(
          [
            { id: 'palette', label: '60/30/10 配色' },
            { id: 'radius', label: '同心圆角公式' },
            { id: 'elevation', label: '细边 vs 脏阴影' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={aspectTab === tab.id}
            aria-controls={`${panelId}-${tab.id}`}
            onClick={() => {
              markInteracted();
              setAspectTab(tab.id);
            }}
            style={getButtonStyle(aspectTab === tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active Sub-panel */}
      {aspectTab === 'palette' && (
        <div
          id={`${panelId}-palette`}
          role="tabpanel"
          style={{
            background: VARS.page,
            border: `1px solid ${VARS.hairline}`,
            borderRadius: 8,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              height: 20,
              borderRadius: 6,
              overflow: 'hidden',
              display: 'flex',
              border: `1px solid ${VARS.hairline}`,
            }}
          >
            {badPalette ? (
              <>
                <div style={{ flex: 1, background: '#FFF494' }} />
                <div style={{ flex: 1, background: '#6CF0C2' }} />
                <div style={{ flex: 1, background: '#FF5252' }} />
                <div style={{ flex: 1, background: '#D900FF' }} />
                <div style={{ flex: 1, background: '#1133FF' }} />
              </>
            ) : (
              <>
                <div style={{ flex: 6, background: genre.color60.hex }} />
                <div style={{ flex: 3, background: genre.color30.hex }} />
                <div style={{ flex: 1, background: genre.color10.hex }} />
              </>
            )}
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: VARS.mono,
              fontSize: 12,
              color: VARS.ink2,
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {badPalette ? (
              <span style={{ color: VARS.bad, fontWeight: 700 }}>
                ▲ 五色均分各 20%：没有视觉主角
              </span>
            ) : (
              <>
                <span>60% {genre.color60.hex}</span>
                <span>30% {genre.color30.hex}</span>
                <span>10% {genre.color10.hex}</span>
              </>
            )}
          </div>
          <button
            type="button"
            aria-pressed={badPalette}
            onClick={() => {
              markInteracted();
              setBadPalette((v) => !v);
            }}
            style={{
              ...getButtonStyle(badPalette),
              flex: 'none',
              width: '100%',
              borderWidth: badPalette ? 1.5 : 1,
              borderColor: badPalette ? VARS.bad : VARS.hairline,
              background: badPalette ? VARS.surface : VARS.subtle,
              color: badPalette ? VARS.bad : VARS.ink,
            }}
          >
            {badPalette ? '切回 60/30/10 规范配比' : '反例：五颜六色失衡'}
          </button>
        </div>
      )}

      {aspectTab === 'radius' && (
        <div
          id={`${panelId}-radius`}
          role="tabpanel"
          style={{
            background: VARS.page,
            border: `1px solid ${VARS.hairline}`,
            borderRadius: 8,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              fontFamily: VARS.mono,
              fontSize: 13,
              fontWeight: 700,
              color: badRadius ? VARS.bad : VARS.good,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {badRadius
              ? `反例：外 ${genre.outerRadius}px = 内 ${computedInnerRadius}px（边距 ${genre.pad}px 处发胖）`
              : `外圆角 = 内圆角 + 边距 → ${genre.outerRadius}px = ${computedInnerRadius}px + ${genre.pad}px`}
          </div>
          <div style={{ fontSize: 12, color: VARS.ink2, lineHeight: 1.45 }}>
            内外层圆角同心时，四个转角的留白厚度完全相等；写成相同圆角会产生视觉“夹角发胖”。
          </div>
          <button
            type="button"
            aria-pressed={badRadius}
            onClick={() => {
              markInteracted();
              setBadRadius((v) => !v);
            }}
            style={{
              ...getButtonStyle(badRadius),
              flex: 'none',
              width: '100%',
              borderWidth: badRadius ? 1.5 : 1,
              borderColor: badRadius ? VARS.bad : VARS.hairline,
              background: badRadius ? VARS.surface : VARS.subtle,
              color: badRadius ? VARS.bad : VARS.ink,
            }}
          >
            {badRadius ? '恢复同心圆角公式' : '反例：内外同角发胖'}
          </button>
        </div>
      )}

      {aspectTab === 'elevation' && (
        <div
          id={`${panelId}-elevation`}
          role="tabpanel"
          style={{
            background: VARS.page,
            border: `1px solid ${VARS.hairline}`,
            borderRadius: 8,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              fontFamily: VARS.mono,
              fontSize: 12,
              fontWeight: 700,
              color: badElevation ? VARS.bad : VARS.good,
            }}
          >
            {badElevation
              ? '▲ 反例：0 22px 42px rgba(0,0,0,0.45) 脏灰重阴影'
              : '● 推荐：1px tonal hairline + 表面色阶微差'}
          </div>
          <div style={{ fontSize: 12, color: VARS.ink2, lineHeight: 1.45 }}>
            精密界面依靠亮度阶梯与 1px 细线建立层次，重阴影会让画面发脏并削弱边界锐度。
          </div>
          <button
            type="button"
            aria-pressed={badElevation}
            onClick={() => {
              markInteracted();
              setBadElevation((v) => !v);
            }}
            style={{
              ...getButtonStyle(badElevation),
              flex: 'none',
              width: '100%',
              borderWidth: badElevation ? 1.5 : 1,
              borderColor: badElevation ? VARS.bad : VARS.hairline,
              background: badElevation ? VARS.surface : VARS.subtle,
              color: badElevation ? VARS.bad : VARS.ink,
            }}
          >
            {badElevation ? '切回色调细边分层' : '反例：脏灰大阴影'}
          </button>
        </div>
      )}
    </div>
  );
}
