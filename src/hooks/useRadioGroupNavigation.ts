import { useCallback, useRef, type KeyboardEvent } from 'react';

interface UseRadioGroupNavigationParams<T extends string> {
  /** Lista ordenada dos valores pertencentes ao grupo de rádio. */
  options: readonly T[];
  /** Valor atualmente selecionado no grupo. */
  selectedValue: T;
  /** Callback acionado na troca de opção; indica se a mudança veio por tecla de seta. */
  onSelect: (value: T, fromKeyboard?: boolean) => void;
  /** Ação opcional executada ao pressionar Shift+Tab dentro do grupo. */
  onShiftTabOut?: () => void;
}

/**
 * Implementa navegação WAI-ARIA de radiogroup com roving tabindex e setas cíclicas.
 * Apenas o item ativo recebe tabIndex 0 para que Tab avance direto à próxima seção.
 */
export function useRadioGroupNavigation<T extends string>({
  options,
  selectedValue,
  onSelect,
  onShiftTabOut,
}: UseRadioGroupNavigationParams<T>) {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = options.indexOf(selectedValue);
  const focusableIndex = selectedIndex >= 0 ? selectedIndex : 0;

  const focusSelected = useCallback(() => {
    itemRefs.current[focusableIndex]?.focus();
  }, [focusableIndex]);

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Tab' && event.shiftKey && onShiftTabOut) {
        event.preventDefault();
        onShiftTabOut();
        return;
      }
      if (options.length === 0) return;

      let step = 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step = 1;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step = -1;
      if (step === 0) return;

      event.preventDefault();
      const nextIndex = (index + step + options.length) % options.length;
      const nextValue = options[nextIndex];
      if (nextValue === undefined) return;
      onSelect(nextValue, true);
      itemRefs.current[nextIndex]?.focus();
    },
    [onSelect, onShiftTabOut, options]
  );

  const getItemProps = (value: T, index: number) => ({
    ref: (element: HTMLButtonElement | null) => {
      itemRefs.current[index] = element;
    },
    role: 'radio' as const,
    'aria-checked': value === selectedValue,
    tabIndex: index === focusableIndex ? 0 : -1,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => handleKeyDown(index, event),
  });

  return { focusSelected, getItemProps };
}
