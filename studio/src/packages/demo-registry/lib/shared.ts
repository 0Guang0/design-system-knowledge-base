import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

export type LabThemeMode = 'editorial' | 'precision-dark';

export const VARS = {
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

export function getButtonStyle(
  active: boolean,
  overrides?: CSSProperties
): CSSProperties {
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
    ...overrides,
  };
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent): void =>
      setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function readThemeMode(): LabThemeMode {
  if (typeof document === 'undefined') {
    return 'editorial';
  }
  return document.documentElement.getAttribute('data-theme') === 'precision-dark'
    ? 'precision-dark'
    : 'editorial';
}

export function useThemeMode(): LabThemeMode {
  const [theme, setTheme] = useState<LabThemeMode>(readThemeMode);

  useEffect(() => {
    const sync = (): void => {
      setTheme(readThemeMode());
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  return theme;
}

export function useInteractedOnce(onInteracted?: () => void): () => void {
  const interactedRef = useRef(false);
  const callbackRef = useRef(onInteracted);
  callbackRef.current = onInteracted;

  return useCallback(() => {
    if (!interactedRef.current) {
      interactedRef.current = true;
      callbackRef.current?.();
    }
  }, []);
}
