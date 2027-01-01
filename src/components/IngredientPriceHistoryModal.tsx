import { X } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { formatConversionNumber } from '@/src/utils/unitConversion';
import { ListPaginationFooter } from './ListPaginationFooter';

interface IngredientPriceHistoryModalProps {
  ingredient: Ingredient | null;
  entries: IngredientPriceHistoryEntry[];
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

/** Modal que exibe o histórico cronológico de preços de um ingrediente. */
export function IngredientPriceHistoryModal({
  ingredient,
  entries,
  loading,
  error,
  onClose,
}: IngredientPriceHistoryModalProps) {
  const pagination = useListPagination(entries, ingredient?.id ?? '', 30);
  if (!ingredient) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[#1E1916]">Histórico de preços</h2>
            <p className="truncate text-xs text-[#5C534E]">
              {ingredient.name} · Atual: <strong className="font-mono text-[#1E1916]">{formatCents(ingredient.costCents)}/{ingredient.unit}</strong>
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          {loading && <p className="py-8 text-center text-sm text-[#5C534E]">Carregando histórico...</p>}
          {!loading && error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
          {!loading && !error && entries.length === 0 && (
            <p className="py-8 text-center text-sm text-[#5C534E]">Nenhuma alteração registrada ainda para este ingrediente.</p>
          )}
          {!loading && !error && entries.length > 0 && (
            <>
              <ul className="divide-y divide-[#F0EEE8]">
                {pagination.visibleItems.map((entry) => {
                  const diff = entry.previousCostCents === null ? 0 : entry.newCostCents - entry.previousCostCents;
                  const diffLabel = diff > 0 ? `+${formatCents(diff)}` : formatCents(diff);
                  const hasPackage = entry.packageQuantity !== undefined && entry.packageUnit && entry.totalPriceCents !== undefined;
                  return (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#1E1916]">
                          {formatDateBr(entry.noteDate)} · {entry.source === 'nota_compra' ? 'Nota de compra' : 'Edição manual'}
                        </p>
                        {(entry.supplier || entry.brand) && (
                          <p className="truncate text-[#5C534E]">
                            {entry.supplier || 'Sem fornecedor'}
                            {entry.brand && <span className="font-medium text-[#1E1916]"> · Marca: {entry.brand}</span>}
                          </p>
                        )}
                        {hasPackage && (
                          <p className="truncate font-mono text-[11px] text-[#5C534E]">
                            Embalagem: {formatConversionNumber(entry.packageQuantity!)} {entry.packageUnit} por {formatCents(entry.totalPriceCents!)}
                          </p>
                        )}
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-[#1E1916]">
                          {entry.previousCostCents === null ? 'Inicial' : formatCents(entry.previousCostCents)} → {formatCents(entry.newCostCents)}/{entry.unit}
                        </p>
                        {entry.previousCostCents !== null && diff !== 0 && (
                          <p className={diff > 0 ? 'font-semibold text-[#962610]' : 'font-semibold text-[#15803D]'}>
                            {diffLabel}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <ListPaginationFooter
                shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
                pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
