import { useEffect, useState } from 'react';

export const DEFAULT_UI_PAGE_SIZE = 40;

/**
 * Controla paginação incremental no cliente para listas longas ou resultados de busca,
 * exibindo em lotes sem descartar registros.
 */
export function useListPagination<T>(
  items: readonly T[],
  resetKey: string | number = '',
  pageSize = DEFAULT_UI_PAGE_SIZE,
) {
  const safeSize = Math.max(1, Math.trunc(pageSize));
  const [visibleCount, setVisibleCount] = useState(safeSize);

  useEffect(() => {
    setVisibleCount(safeSize);
  }, [resetKey, safeSize]);

  const totalCount = items.length;
  const shownCount = Math.min(visibleCount, totalCount);
  const remainingCount = Math.max(0, totalCount - shownCount);

  return {
    visibleItems: items.slice(0, shownCount),
    shownCount,
    totalCount,
    remainingCount,
    hasMore: remainingCount > 0,
    pageSize: safeSize,
    loadMore: () => setVisibleCount((prev) => prev + safeSize),
    showAll: () => setVisibleCount(totalCount),
  };
}
