import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DemoProps } from '../types';

type PresetId = 'white-on-bright' | 'ink-on-paper' | 'gray-on-light';

interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

interface ContrastPreset {
  readonly id: PresetId;
  readonly label: string;
  readonly fg: RgbColor;
  readonly fgHex: string;
  /** Brightest / worst-case background patch under the text (without scrim) */
  readonly bgLight: RgbColor;
  /** Secondary background color for the colorful gradient backdrop */
  readonly bgAccent: RgbColor;
  readonly cssBackdrop: string;
  readonly suggestedScrim: number;
}

const PRESETS: Readonly<Record<PresetId, ContrastPreset>> = {
  'white-on-bright': {
    id: 'white-on-bright',
    label: '白字+彩底',
    fg: { r: 255, g: 255, b: 255 },
    fgHex: '#FFFFFF',
    bgLight: { r: 255, g: 204, b: 122 },
    bgAccent: { r: 200, g: 75, b: 49 },
    cssBackdrop:
      'radial-gradient(circle at 22% 24%, #FFCC7A 0%, #F28B50 42%, #C84B31 76%, #284B7A 100%)',
    suggestedScrim: 0.45,
  },
  'ink-on-paper': {
    id: 'ink-on-paper',
    label: '深墨+暖纸',
    fg: { r: 20, g: 20, b: 19 },
    fgHex: '#141413',
    bgLight: { r: 247, g: 245, b: 240 },
    bgAccent: { r: 229, g: 222, b: 208 },
    cssBackdrop: 'linear-gradient(135deg, #F7F5F0 0%, #EFECE4 55%, #E5DEC8 100%)',
    suggestedScrim: 0,
  },
  'gray-on-light': {
    id: 'gray-on-light',
    label: '灰字+浅底',
    fg: { r: 158, g: 156, b: 150 },
    fgHex: '#9E9C96',
    bgLight: { r: 242, g: 240, b: 235 },
    bgAccent: { r: 220, g: 217, b: 210 },
    cssBackdrop: 'linear-gradient(135deg, #F2F0EB 0%, #DCD9D2 100%)',
    suggestedScrim: 0,
  },
};

const PRESET_ORDER: readonly PresetId[] = [
  'white-on-bright',
  'ink-on-paper',
  'gray-on-light',
];

const SCRIM_COLOR: RgbColor = { r: 10, g: 12, b: 16 };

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

function channelToLinear(value: number): number {
  const srgb = value / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: RgbColor): number {
  return (
    0.2126 * channelToLinear(color.r) +
    0.7152 * channelToLinear(color.g) +
    0.0722 * channelToLinear(color.b)
  );
}

function blendOver(top: RgbColor, bottom: RgbColor, alpha: number): RgbColor {
  return {
    r: top.r * alpha + bottom.r * (1 - alpha),
    g: top.g * alpha + bottom.g * (1 - alpha),
    b: top.b * alpha + bottom.b * (1 - alpha),
  };
}

function contrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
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

export function WcagGlassLab({ focusAspect, onInteracted }: DemoProps) {
  const [presetId, setPresetId] = useState<PresetId>('white-on-bright');
  const [scrimPct, setScrimPct] = useState<number>(20);
  const [blurPx, setBlurPx] = useState<number>(12);
  const [grainOn, setGrainOn] = useState<boolean>(true);
  const [hitSize, setHitSize] = useState<32 | 44>(
    focusAspect === 'hit-target' ? 32 : 44
  );

  const interactedRef = useRef(false);
  const scrimInputId = useId();
  const blurInputId = useId();
  const grainFilterId = useId();

  useEffect(() => {
    if (focusAspect === 'hit-target') {
      setHitSize(32);
    } else if (focusAspect === 'glass') {
      setPresetId('white-on-bright');
      setGrainOn(true);
    }
  }, [focusAspect]);

  const markInteracted = () => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      onInteracted?.();
    }
  };

  const preset = PRESETS[presetId];
  const scrimAlpha = scrimPct / 100;
  const effBgLight = blendOver(SCRIM_COLOR, preset.bgLight, scrimAlpha);
  const effBgAccent = blendOver(SCRIM_COLOR, preset.bgAccent, scrimAlpha);
  const ratioLight = contrastRatio(preset.fg, effBgLight);
  const ratioAccent = contrastRatio(preset.fg, effBgAccent);
  const worstRatio = Math.min(ratioLight, ratioAccent);

  const wcagPassAA = worstRatio >= 4.5;
  const wcagPassAAA = worstRatio >= 7.0;
  const wcagColor = wcagPassAA ? VARS.good : VARS.bad;
  const wcagLabel = wcagPassAAA
    ? 'AA/AAA 达标'
    : wcagPassAA
      ? 'AA 达标'
      : '对比度不达标';

  const isHitFocus = focusAspect === 'hit-target';
  const isGlassFocus = focusAspect === 'glass';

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
      {/* Hidden static SVG feTurbulence filter definition */}
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        style={{ position: 'absolute', pointerEvents: 'none' }}
      >
        <defs>
          <filter id={grainFilterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.8"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Live WCAG 2.1 Ratio Banner */}
      <div
        role="status"
        aria-live="polite"
        style={{
          border: `1.5px solid ${wcagColor}`,
          background: VARS.page,
          borderRadius: 8,
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontFamily: VARS.mono,
            fontSize: 16,
            fontWeight: 800,
            color: wcagColor,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {worstRatio.toFixed(1)}:1 {wcagLabel}
        </span>
        <span
          style={{
            fontFamily: VARS.mono,
            fontSize: 12,
            color: VARS.ink2,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          (L1+0.05)/(L2+0.05) · 正文门槛 4.5:1
        </span>
      </div>

      {/* Color Presets */}
      <div
        role="group"
        aria-label="前景与背景预设"
        style={{ display: 'flex', gap: 6, width: '100%' }}
      >
        {PRESET_ORDER.map((id) => {
          const item = PRESETS[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={presetId === id}
              onClick={() => {
                markInteracted();
                setPresetId(id);
                setScrimPct(Math.round(item.suggestedScrim * 100));
              }}
              style={getButtonStyle(presetId === id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Live Glass + Scrim Preview */}
      <div
        style={{
          position: 'relative',
          borderRadius: 12,
          overflow: 'hidden',
          border: `1.5px solid ${isGlassFocus ? VARS.accent : VARS.hairline}`,
          background: preset.cssBackdrop,
          padding: 18,
          minHeight: 160,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
        }}
      >
        {/* Decorative shapes underneath so blur is visibly obvious */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 12,
            left: 16,
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: presetId === 'ink-on-paper' ? '#C84B31' : '#FFE08A',
            opacity: presetId === 'ink-on-paper' ? 0.25 : 0.9,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 10,
            right: 20,
            width: 72,
            height: 36,
            borderRadius: 999,
            background: presetId === 'ink-on-paper' ? '#141413' : '#2563EB',
            opacity: presetId === 'ink-on-paper' ? 0.14 : 0.72,
          }}
        />

        {/* Glass card with dark scrim underneath text */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            borderRadius: 10,
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.26)',
            backdropFilter: `blur(${blurPx}px)`,
            WebkitBackdropFilter: `blur(${blurPx}px)`,
            background: `rgba(10, 12, 16, ${scrimAlpha})`,
            padding: 14,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {/* Static SVG grain layer */}
          {grainOn && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                filter: `url(#${grainFilterId})`,
                opacity: 0.16,
                pointerEvents: 'none',
              }}
            />
          )}

          <div
            style={{
              position: 'relative',
              color: preset.fgHex,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
              毛玻璃文字可读性测试
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.5 }}>
              前景 {preset.fgHex} · 暗幕 {scrimPct}% · 模糊 {blurPx}px
            </div>
            <div
              style={{
                marginTop: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              {/* Simulated touch target specimen showing 44x44 safe zone outline */}
              <div
                style={{
                  position: 'relative',
                  width: Math.max(44, hitSize),
                  height: 44,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border:
                    hitSize < 44
                      ? '1.5px dashed rgba(255, 110, 106, 0.95)'
                      : '1.5px dashed rgba(74, 222, 128, 0.85)',
                  borderRadius: 8,
                  padding: '0 6px',
                  boxSizing: 'content-box',
                  minWidth: 88,
                }}
              >
                <span
                  style={{
                    height: hitSize,
                    minWidth: 84,
                    padding: '0 12px',
                    borderRadius: 6,
                    background: '#141413',
                    color: '#FFFFFF',
                    border: '1px solid rgba(255,255,255,0.45)',
                    fontSize: 12,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxSizing: 'border-box',
                  }}
                >
                  {hitSize}px 按钮
                </span>
              </div>
              <span
                style={{
                  fontFamily: VARS.mono,
                  fontSize: 12,
                  color: preset.fgHex,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {hitSize < 44 ? '误触风险：低于 44px' : '热区 ≥ 44×44px'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sliders: Scrim & Blur */}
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
            <label htmlFor={scrimInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              文字下方暗幕透明度 scrim
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: VARS.ink2,
              }}
            >
              {scrimPct}%
            </span>
          </div>
          <input
            id={scrimInputId}
            type="range"
            min={0}
            max={75}
            step={1}
            value={scrimPct}
            onChange={(e) => {
              markInteracted();
              setScrimPct(Number(e.target.value));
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
            <label htmlFor={blurInputId} style={{ fontWeight: 600, color: VARS.ink }}>
              毛玻璃模糊半径 blur
            </label>
            <span
              style={{
                fontFamily: VARS.mono,
                fontVariantNumeric: 'tabular-nums',
                color: VARS.ink2,
              }}
            >
              {blurPx}px
            </span>
          </div>
          <input
            id={blurInputId}
            type="range"
            min={0}
            max={24}
            step={1}
            value={blurPx}
            onChange={(e) => {
              markInteracted();
              setBlurPx(Number(e.target.value));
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

      {/* Grain & Hit-Target Toggles */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          padding: isHitFocus ? 10 : 0,
          borderRadius: 8,
          border: isHitFocus ? `1.5px solid ${VARS.accent}` : 'none',
          background: isHitFocus ? VARS.page : 'transparent',
        }}
      >
        <button
          type="button"
          aria-pressed={grainOn}
          onClick={() => {
            markInteracted();
            setGrainOn((v) => !v);
          }}
          style={{
            ...getButtonStyle(grainOn),
            flex: 'none',
            width: '100%',
          }}
        >
          静态 SVG feTurbulence 颗粒噪点：{grainOn ? '开' : '关'}
        </button>

        <div
          role="group"
          aria-label="按钮热区尺寸切换"
          style={{ display: 'flex', gap: 8, width: '100%' }}
        >
          <button
            type="button"
            aria-pressed={hitSize === 32}
            onClick={() => {
              markInteracted();
              setHitSize(32);
            }}
            style={{
              ...getButtonStyle(hitSize === 32),
              borderWidth: hitSize === 32 ? 1.5 : 1,
              borderColor: hitSize === 32 ? VARS.bad : VARS.hairline,
              background: hitSize === 32 ? VARS.surface : VARS.subtle,
              color: hitSize === 32 ? VARS.bad : VARS.ink,
            }}
          >
            32px 误触反例
          </button>
          <button
            type="button"
            aria-pressed={hitSize === 44}
            onClick={() => {
              markInteracted();
              setHitSize(44);
            }}
            style={{
              ...getButtonStyle(hitSize === 44),
              borderWidth: hitSize === 44 ? 1.5 : 1,
              borderColor: hitSize === 44 ? VARS.good : VARS.hairline,
              background: hitSize === 44 ? VARS.surface : VARS.subtle,
              color: hitSize === 44 ? VARS.good : VARS.ink,
            }}
          >
            44px 无障碍达标
          </button>
        </div>
      </div>
    </div>
  );
}
