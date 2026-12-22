import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const dialogStack: symbol[] = [];
let scrollLockCount = 0;
let savedBodyOverflow = '';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  );
  return candidates.filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    let closed = el.closest('details:not([open])');
    if (closed && el.tagName === 'SUMMARY' && el.parentElement === closed) {
      closed = closed.parentElement?.closest('details:not([open])') ?? null;
    }
    if (closed) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export interface UseDialogA11yOptions {
  open: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Shared accessibility lifecycle for modal dialogs and drawers:
 * - Ref-counted body scroll lock across stacked dialogs
 * - Focus trap (Tab / Shift+Tab) inside the active dialog
 * - Initial focus + focus restoration on close
 * - Stack-ordered Escape handling (closes only the topmost dialog)
 */
export function useDialogA11y({
  open,
  onClose,
  containerRef,
  initialFocusRef,
  fallbackFocusRef,
}: UseDialogA11yOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }

    const token = Symbol('dialog');
    dialogStack.push(token);

    if (scrollLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    scrollLockCount += 1;

    const prevFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTarget = initialFocusRef?.current ?? containerRef.current;
    focusTarget?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (dialogStack[dialogStack.length - 1] !== token) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key !== 'Tab') {
        return;
      }

      const container = containerRef.current;
      if (!container) {
        return;
      }

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (!first || !last) {
          return;
        }
        if (active === first || active === container || !container.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!first || !last) {
          return;
        }
        if (active === last || !container.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      const idx = dialogStack.indexOf(token);
      if (idx !== -1) {
        dialogStack.splice(idx, 1);
      }
      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      if (prevFocused && prevFocused.isConnected) {
        prevFocused.focus();
      } else {
        fallbackFocusRef?.current?.focus();
      }
    };
  }, [open, containerRef, initialFocusRef, fallbackFocusRef]);
}
