import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import type { DemoProps } from '../types';
import {
  VARS,
  useInteractedOnce,
  usePrefersReducedMotion,
  useThemeMode,
} from './shared';

type BranchKey = 'accelerate' | 'guardrail';

interface BranchSpec {
  id: BranchKey;
  label: string;
  route: string;
  leftMetric: string;
  rightMetric: string;
  leftNote: string;
  rightNote: string;
  driftPath: string;
  safePath: string;
  stageCue: string;
}

const BRANCHES: Record<BranchKey, BranchSpec> = {
  accelerate: {
    id: 'accelerate',
    label: '分支：加速放开',
    route: '/futures?branch=accelerate',
    leftMetric: '+310% 偏差',
    rightMetric: '+18% 增速',
    leftNote: '无门禁放开 → 6 季后失控漂移',
    rightNote: '自动校验 → 稳态加速交付',
    driftPath: 'M 20 156 Q 110 148 180 112 T 340 24',
    safePath: 'M 20 156 Q 115 138 190 116 T 340 84',
    stageCue:
      '[停顿 1.5s] “如果把审核门禁全部放开，前两周看似快了 20%，但第 6 季度偏差放大到 310%。” → [向左拖动幕帘，让观众自己看见分叉口]',
  },
  guardrail: {
    id: 'guardrail',
    label: '分支：安全门禁',
    route: '/futures?branch=guardrail',
    leftMetric: '+140% 返工',
    rightMetric: '99.4% 达标',
    leftNote: '少 1° 校准 → 累计成本翻倍',
    rightNote: '硬指标门禁 → 可复现护航',
    driftPath: 'M 20 158 Q 105 142 185 120 T 340 52',
    safePath: 'M 20 158 Q 120 152 210 142 T 340 124',
    stageCue:
      '[放慢语速] “切换为安全门禁分支后，右屏曲线稳稳贴在护栏走廊内，返工归零。” → [指向 /futures?branch=guardrail 留档链接]',
  },
};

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

export function SplitWorldDeckLab({ focusAspect, onInteracted }: DemoProps) {
  const themeMode = useThemeMode();
  const isDark = themeMode === 'precision-dark';
  const reducedMotion = usePrefersReducedMotion();
  const markInteracted = useInteractedOnce(onInteracted);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const [splitPct, setSplitPct] = useState(50);
  const [branch, setBranch] = useState<BranchKey>('guardrail');
  const [cinemaPlaying, setCinemaPlaying] = useState(true);
  const [takenOver, setTakenOver] = useState(false);
  const [printMode, setPrintMode] = useState(false);

  const current = BRANCHES[branch];

  const takeover = useCallback(() => {
    markInteracted();
    setCinemaPlaying(false);
    setTakenOver(true);
  }, [markInteracted]);

  // Smooth Auto-Play Cinema oscillation
  useEffect(() => {
    if (!cinemaPlaying || printMode) return;
    if (reducedMotion) {
      const id = window.setInterval(() => {
        setSplitPct((prev) => (prev < 50 ? 68 : 32));
      }, 2200);
      return () => window.clearInterval(id);
    }

    let rafId = 0;
    const start = performance.now();
    const base = splitPct;
    const tick = (now: number): void => {
      const t = (now - start) / 1000;
      const wave = Math.sin(t * 0.95) * 26;
      const next = Math.max(16, Math.min(84, base + wave));
      setSplitPct(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // Intentionally omit splitPct so oscillation doesn't reset start time every frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cinemaPlaying, printMode, reducedMotion]);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(4, Math.min(96, ratio)));
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (printMode) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    takeover();
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || printMode) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const highlightCinema = focusAspect === 'cinema';
  const highlightScrollVt = focusAspect === 'scroll-vt';

  const leftBg = isDark ? '#2B1816' : '#FBEAE6';
  const rightBg = isDark ? '#14261E' : '#E7F5EE';

  return (
    <div style={cardStyle}>
      {/* Compact top status strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
          marginBottom: 10,
        }}
      >
        <span
          style={{
            fontFamily: VARS.mono,
            fontSize: 12,
            color: printMode
              ? VARS.ink
              : cinemaPlaying
                ? VARS.accent
                : VARS.good,
            fontWeight: 700,
          }}
        >
          {printMode
            ? 'PRINT ARCHIVE · 同源静态快照'
            : cinemaPlaying
              ? '自动放映中 · 轻触即接管'
              : takenOver
                ? '演讲者已接管'
                : '手动对比模式'}
        </span>
        <span
          style={{
            fontFamily: VARS.mono,
            fontSize: 12,
            color: VARS.muted,
          }}
        >
          {current.route}
        </span>
      </div>

      {/* Print-Safe Static Archive mode expands both worlds side by side */}
      {printMode ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
            gap: 8,
            marginBottom: 10,
          }}
        >
          <WorldCard
            title="偏差 1° · 指数漂移"
            metric={current.leftMetric}
            note={current.leftNote}
            bg={leftBg}
            stroke={VARS.bad}
            path={current.driftPath}
            isDark={isDark}
            showTransitionBadge={false}
          />
          <WorldCard
            title="精准对齐 · 稳态护航"
            metric={current.rightMetric}
            note={current.rightNote}
            bg={rightBg}
            stroke={VARS.good}
            path={current.safePath}
            isDark={isDark}
            showTransitionBadge={false}
          />
        </div>
      ) : (
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            position: 'relative',
            width: '100%',
            height: 214,
            borderRadius: 10,
            overflow: 'hidden',
            border: `1px solid ${VARS.hairline}`,
            marginBottom: 8,
            userSelect: 'none',
            touchAction: 'none',
            cursor: 'ew-resize',
          }}
        >
          {/* Right World (base layer, clipped right of divider to prevent overlap on narrow viewports) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `inset(0 0 0 ${splitPct}%)`,
              WebkitClipPath: `inset(0 0 0 ${splitPct}%)`,
            }}
          >
            <WorldSvgLayer
              side="right"
              title="精准对齐 · 稳态护航"
              metric={current.rightMetric}
              note={current.rightNote}
              bg={rightBg}
              stroke={VARS.good}
              path={current.safePath}
              isDark={isDark}
              transitionEnabled={!reducedMotion && highlightScrollVt}
            />
          </div>

          {/* Left World (clipped layer controlled by splitPct) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
              WebkitClipPath: `inset(0 ${100 - splitPct}% 0 0)`,
            }}
          >
            <WorldSvgLayer
              side="left"
              title="偏差 1° · 指数漂移"
              metric={current.leftMetric}
              note={current.leftNote}
              bg={leftBg}
              stroke={VARS.bad}
              path={current.driftPath}
              isDark={isDark}
              transitionEnabled={!reducedMotion && highlightScrollVt}
            />
          </div>

          {/* Draggable vertical curtain divider */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${splitPct}%`,
              width: 2,
              background: VARS.accent,
              transform: 'translateX(-1px)',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                minWidth: 44,
                height: 28,
                padding: '0 6px',
                borderRadius: 999,
                background: VARS.accent,
                color: VARS.accentContrast,
                fontFamily: VARS.mono,
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.22)',
              }}
            >
              {Math.round(splitPct)}%
            </div>
          </div>
        </div>
      )}

      {/* Stage-Cue speaker note visible after takeover or in print archive */}
      <div
        style={{
          padding: '9px 11px',
          borderRadius: 8,
          marginBottom: 10,
          background: VARS.subtle,
          border: `1px solid ${takenOver || printMode ? VARS.good : VARS.hairline}`,
          color: VARS.ink2,
          fontSize: 13,
          lineHeight: 1.45,
        }}
      >
        <strong style={{ color: VARS.ink }}>
          {printMode
            ? '归档讲稿脚注 · '
            : takenOver
              ? '舞台提示型讲稿（Stage-Cue）· '
              : '自动放映提词 · '}
        </strong>
        {current.stageCue}
      </div>

      {/* Print mode hides interactive controls except exit button */}
      {printMode ? (
        <button
          type="button"
          onClick={() => {
            markInteracted();
            setPrintMode(false);
          }}
          style={{
            minHeight: 44,
            width: '100%',
            borderRadius: 8,
            border: `1px solid ${VARS.strong}`,
            background: VARS.surface,
            color: VARS.ink,
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          返回交互放映模式
        </button>
      ) : (
        <>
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
              <span>双世界幕帘比例（键盘可精调）</span>
              <strong
                style={{
                  fontFamily: VARS.mono,
                  fontSize: 12,
                  color: VARS.ink,
                  flexShrink: 0,
                }}
              >
                {Math.round(splitPct)}%
              </strong>
            </span>
            <input
              type="range"
              min={4}
              max={96}
              step={1}
              value={Math.round(splitPct)}
              aria-label="调整双世界对比幕帘分割比例"
              onChange={(e) => {
                takeover();
                setSplitPct(Number(e.target.value));
              }}
              style={{
                width: '100%',
                minHeight: 44,
                accentColor: VARS.accent,
                cursor: 'pointer',
              }}
            />
          </label>

          {/* Branching State buttons */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              marginBottom: 8,
              padding: highlightScrollVt ? 4 : 0,
              borderRadius: 10,
              border: highlightScrollVt ? `2px solid ${VARS.accent}` : 'none',
            }}
          >
            {(['accelerate', 'guardrail'] as BranchKey[]).map((key) => {
              const active = branch === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    takeover();
                    setBranch(key);
                  }}
                  style={{
                    minHeight: 44,
                    flex: '1 1 0',
                    minWidth: 0,
                    padding: '0 8px',
                    borderRadius: 8,
                    border: `1px solid ${active ? VARS.accent : VARS.hairline}`,
                    background: active ? VARS.accent : VARS.subtle,
                    color: active ? VARS.accentContrast : VARS.ink,
                    fontSize: 13,
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                    transition: reducedMotion
                      ? 'none'
                      : 'background-color 180ms ease, color 180ms ease',
                  }}
                >
                  {highlightScrollVt && active ? '★ ' : ''}
                  {BRANCHES[key].label}
                </button>
              );
            })}
          </div>

          {/* Cinema Auto-Play / Print Preview controls */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              aria-pressed={cinemaPlaying}
              onClick={() => {
                markInteracted();
                setCinemaPlaying((v) => {
                  const next = !v;
                  if (!next) setTakenOver(true);
                  return next;
                });
              }}
              style={{
                minHeight: 44,
                flex: '1 1 0',
                minWidth: 0,
                padding: '0 8px',
                borderRadius: 8,
                border: highlightCinema
                  ? `2px solid ${VARS.accent}`
                  : `1px solid ${cinemaPlaying ? VARS.good : VARS.strong}`,
                background: VARS.subtle,
                color: VARS.ink,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {highlightCinema ? '★ ' : ''}
              {cinemaPlaying ? '暂停自动放映' : '开启自动放映'}
            </button>
            <button
              type="button"
              onClick={() => {
                markInteracted();
                setCinemaPlaying(false);
                setPrintMode(true);
              }}
              style={{
                minHeight: 44,
                flex: '1 1 0',
                minWidth: 0,
                padding: '0 8px',
                borderRadius: 8,
                border: `1px solid ${VARS.strong}`,
                background: VARS.surface,
                color: VARS.ink,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              模拟 @media print
            </button>
          </div>
        </>
      )}
    </div>
  );
}

interface WorldSvgProps {
  side: 'left' | 'right';
  title: string;
  metric: string;
  note: string;
  bg: string;
  stroke: string;
  path: string;
  isDark: boolean;
  transitionEnabled: boolean;
}

function WorldSvgLayer({
  side,
  title,
  metric,
  note,
  bg,
  stroke,
  path,
  isDark,
  transitionEnabled,
}: WorldSvgProps) {
  const isLeft = side === 'left';
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: bg,
        position: 'relative',
        padding: 12,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isLeft ? 'flex-start' : 'flex-end',
          textAlign: isLeft ? 'left' : 'right',
          zIndex: 1,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontFamily: VARS.mono,
            color: stroke,
            fontWeight: 700,
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: 18,
            fontWeight: 800,
            color: VARS.ink,
            marginTop: 2,
          }}
        >
          {metric}
        </div>
      </div>

      <svg
        viewBox="0 0 360 180"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.9,
        }}
        aria-hidden="true"
      >
        {/* Corridor reference lines */}
        <line
          x1="20"
          y1="156"
          x2="340"
          y2="136"
          stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(20,20,19,0.14)'}
          strokeDasharray="4 4"
          strokeWidth="1.5"
        />
        {!isLeft && (
          <path
            d="M 20 144 L 340 68 L 340 156 L 20 170 Z"
            fill={isDark ? 'rgba(74, 222, 128, 0.08)' : 'rgba(30, 122, 70, 0.08)'}
          />
        )}
        <path
          d={path}
          fill="none"
          stroke={stroke}
          strokeWidth="4"
          strokeLinecap="round"
          style={
            transitionEnabled
              ? { transition: 'd 260ms ease, opacity 260ms ease' }
              : undefined
          }
        />
      </svg>

      <div
        style={{
          fontSize: 12,
          color: VARS.ink2,
          fontWeight: 600,
          textAlign: isLeft ? 'left' : 'right',
          zIndex: 1,
        }}
      >
        {note}
      </div>
    </div>
  );
}

interface WorldCardProps {
  title: string;
  metric: string;
  note: string;
  bg: string;
  stroke: string;
  path: string;
  isDark: boolean;
  showTransitionBadge: boolean;
}

function WorldCard({
  title,
  metric,
  note,
  bg,
  stroke,
  path,
  isDark,
  showTransitionBadge,
}: WorldCardProps) {
  return (
    <div
      style={{
        height: 164,
        borderRadius: 8,
        border: `1px solid ${stroke}`,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <WorldSvgLayer
        side="left"
        title={showTransitionBadge ? `${title} · VT` : title}
        metric={metric}
        note={note}
        bg={bg}
        stroke={stroke}
        path={path}
        isDark={isDark}
        transitionEnabled={false}
      />
    </div>
  );
}
