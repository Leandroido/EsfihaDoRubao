import { useEffect, useRef } from 'react';

/**
 * Aplica foco automático no primeiro campo ao abrir uma tela ou modal de cadastro/edição.
 * Repete após o próximo frame para garantir foco confiável em modais e iframes.
 */
export function useAutoFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (!enabled) return;
    ref.current?.focus({ preventScroll: true });
    const applyFallback = () => {
      const active = document.activeElement;
      const onAnotherField =
        (active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active instanceof HTMLSelectElement) &&
        active !== (ref.current as Element | null);
      if (!onAnotherField) ref.current?.focus({ preventScroll: true });
    };
    const raf = window.requestAnimationFrame(applyFallback);
    const timer = window.setTimeout(applyFallback, 50);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [enabled]);

  return ref;
}
