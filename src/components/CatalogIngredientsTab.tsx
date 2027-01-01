import { useMemo, useState } from 'react';
import { History, Pencil, Plus, Receipt } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { Ingredient, MeasurementUnit } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { formatUnitLabel } from '@/src/utils/unitConversion';
import { normalizeZoneName } from '@/src/utils/zoneLookup';
import { CatalogSearchInput } from './CatalogSearchInput';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogIngredientsTabProps {
  ingredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  onCreate: () => void;
  onEdit: (ingredient: Ingredient) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onViewHistory: (ingredient: Ingredient) => void;
  onOpenPurchaseNote: () => void;
}

/** Lista de ingredientes simples e compostos com busca em tempo real, custo unitário, histórico e nota de compra. */
export function CatalogIngredientsTab({
  ingredients, measurementUnits = [], onCreate, onEdit, onToggleActive, onViewHistory, onOpenPurchaseNote,
}: CatalogIngredientsTabProps) {
  const [search, setSearch] = useState('');
  const filteredIngredients = useMemo(() => {
    const term = normalizeZoneName(search);
    if (!term) return ingredients;
    return ingredients.filter(
      (ingredient) =>
        normalizeZoneName(ingredient.name).includes(term) ||
        (ingredient.lastBrand ? normalizeZoneName(ingredient.lastBrand).includes(term) : false),
    );
  }, [ingredients, search]);
  const pagination = useListPagination(filteredIngredients, search);

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-base font-bold text-[#1E1916]">Ingredientes</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onOpenPurchaseNote} className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
            <Receipt className="h-4 w-4 text-[#B73116]" />
            Nota de compra
          </button>
          <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
            <Plus className="h-4 w-4" />
            Novo ingrediente
          </button>
        </div>
      </div>

      {ingredients.length > 0 && (
        <CatalogSearchInput value={search} onChange={setSearch} placeholder="Buscar ingrediente por nome..." ariaLabel="Buscar ingredientes" />
      )}

      {ingredients.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum ingrediente cadastrado ainda. Clique em Novo ingrediente para começar.
        </p>
      ) : filteredIngredients.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum ingrediente encontrado para a busca.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((ingredient) => (
              <li key={ingredient.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className={`truncate text-sm font-semibold ${ingredient.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                      {ingredient.name}
                    </p>
                    {ingredient.isComposite && (
                      <span className="rounded-md bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B73116]">
                        Composto
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5C534E]">
                    <span>{formatUnitLabel(ingredient.unit, measurementUnits)}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-[#1E1916] tabular-nums">
                      {formatCents(ingredient.costCents)}/{ingredient.unit}
                    </span>
                    {ingredient.lastBrand && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>Marca: {ingredient.lastBrand}</span>
                      </>
                    )}
                    {ingredient.isComposite && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>Rende {ingredient.yieldQuantity ?? 1} {ingredient.unit} ({ingredient.components?.length ?? 0} insumos)</span>
                      </>
                    )}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{ingredient.active ? 'Ativo' : 'Inativo'}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => onViewHistory(ingredient)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    <History className="h-3.5 w-3.5" />
                    Histórico
                  </button>
                  <button type="button" onClick={() => onEdit(ingredient)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => onToggleActive(ingredient.id, !ingredient.active)} className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {ingredient.active ? 'Desativar' : 'Ativar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}
    </div>
  );
}
