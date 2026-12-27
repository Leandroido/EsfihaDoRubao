import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useListPagination } from './useListPagination';

describe('useListPagination', () => {
  it('pagina itens em lotes, permite carregar mais, mostrar tudo e reinicia ao mudar filtro', () => {
    const items = Array.from({ length: 7 }, (_, i) => `item-${i + 1}`);
    const { result, rerender } = renderHook(
      ({ resetKey }) => useListPagination(items, resetKey, 3),
      { initialProps: { resetKey: '' } },
    );

    expect(result.current.visibleItems).toEqual(['item-1', 'item-2', 'item-3']);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.remainingCount).toBe(4);

    act(() => result.current.loadMore());
    expect(result.current.visibleItems).toHaveLength(6);
    expect(result.current.remainingCount).toBe(1);

    rerender({ resetKey: 'novo-filtro' });
    expect(result.current.visibleItems).toHaveLength(3);

    act(() => result.current.showAll());
    expect(result.current.visibleItems).toHaveLength(7);
    expect(result.current.hasMore).toBe(false);
  });
});
