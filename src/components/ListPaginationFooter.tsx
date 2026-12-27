interface ListPaginationFooterProps {
  shownCount: number;
  totalCount: number;
  remainingCount: number;
  pageSize: number;
  onLoadMore: () => void;
  onShowAll: () => void;
}

/** Barra de paginação incremental para carregar listas longas por partes sem perda de registros. */
export function ListPaginationFooter({
  shownCount,
  totalCount,
  remainingCount,
  pageSize,
  onLoadMore,
  onShowAll,
}: ListPaginationFooterProps) {
  if (remainingCount <= 0) return null;
  const nextBatch = Math.min(pageSize, remainingCount);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE8] pt-3">
      <p className="text-xs text-[#5C534E]">
        Exibindo <strong className="text-[#1E1916]">{shownCount}</strong> de{' '}
        <strong className="text-[#1E1916]">{totalCount}</strong>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onLoadMore}
          className="min-h-[36px] rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F0EEE8]"
        >
          Carregar mais (+{nextBatch})
        </button>
        {remainingCount > nextBatch && (
          <button
            type="button"
            onClick={onShowAll}
            className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4] hover:text-[#1E1916]"
          >
            Mostrar todos
          </button>
        )}
      </div>
    </div>
  );
}
