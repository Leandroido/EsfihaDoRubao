import { useMemo, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import type { Product } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { calculateProductProfitCents, getProductIngredientCostCents } from '@/src/utils/ingredientMath';
import { PRODUCT_CATEGORY_LABELS } from '@/src/utils/orderFormat';
import { filterAndSortProductsByQuery } from '@/src/utils/productCode';

interface CatalogProductsTabProps {
  products: Product[];
  onCreate: () => void;
  onEdit: (product: Product) => void;
  onGenerateMissingCodes?: () => void;
  onToggleActive: (id: string, active: boolean) => void;
  onToggleUnavailable: (id: string, unavailable: boolean) => void;
}

/** Lista de produtos do cardápio com código, busca por código/nome, exibição de lucro, composição, edição e disponibilidade. */
export function CatalogProductsTab({ products, onCreate, onEdit, onGenerateMissingCodes, onToggleActive, onToggleUnavailable }: CatalogProductsTabProps) {
  const [search, setSearch] = useState('');
  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const filteredProducts = useMemo(() => filterAndSortProductsByQuery(products, search), [products, search]);
  const hasMissingCode = products.some((p) => !p.code?.trim());

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-base font-bold text-[#1E1916]">Itens do cardápio</h2>
        <div className="flex flex-wrap items-center gap-2">
          {onGenerateMissingCodes && hasMissingCode && (
            <button type="button" onClick={onGenerateMissingCodes} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F0EEE8]">
              Gerar códigos
            </button>
          )}
          <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
            <Plus className="h-4 w-4" />
            Novo produto
          </button>
        </div>
      </div>

      {products.length > 0 && (
        <div className="relative mt-3 w-full min-w-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto por código ou nome..."
            aria-label="Buscar produto cadastrado por código ou nome"
            className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-3 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
          />
        </div>
      )}

      {products.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum produto cadastrado ainda. Clique em Novo produto para começar.
        </p>
      ) : filteredProducts.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum produto encontrado para a busca informada.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#F0EEE8]">
          {filteredProducts.map((product) => {
            const costCents = getProductIngredientCostCents(product, productsById) ?? product.costCents ?? 0;
            const profitCents = calculateProductProfitCents(product, productsById);
            const compsSummary = product.isComposite && product.components?.length
              ? product.components.map((c) => `${c.quantity}x ${c.productName}`).join(', ')
              : '';
            return (
              <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {product.code && (
                      <span className="shrink-0 rounded-md bg-[#EAE8E1] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1E1916]">
                        {product.code}
                      </span>
                    )}
                    <p className={`text-sm font-semibold ${!product.active ? 'text-[#78716C] line-through' : product.unavailable ? 'text-[#78716C]' : 'text-[#1E1916]'}`}>
                      {product.name}
                    </p>
                    {product.isComposite && (
                      <span className="rounded-md bg-[#EAE8E1] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E1916]">
                        Composto
                      </span>
                    )}
                    {product.active && product.unavailable && (
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                        Indisponível no momento
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5C534E]">
                    <span>{PRODUCT_CATEGORY_LABELS[product.category]}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(product.priceCents)}</span>
                    {costCents > 0 && (<><span className="mx-1.5" aria-hidden="true">·</span><span className="font-mono tabular-nums">Custo {formatCents(costCents)}</span></>)}
                    {profitCents !== null && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className={`font-mono font-semibold tabular-nums ${profitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'}`}>
                          Lucro {formatCents(profitCents)}
                        </span>
                      </>
                    )}
                    {(product.ingredients?.length ?? 0) > 0 && (<><span className="mx-1.5" aria-hidden="true">·</span><span>{product.ingredients?.length} ingr.</span></>)}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{!product.active ? 'Inativo' : product.unavailable ? 'Indisponível' : 'Ativo'}</span>
                  </p>
                  {compsSummary && <p className="mt-0.5 truncate text-[11px] text-[#78716C]">{compsSummary}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {product.active && (
                    <button type="button" onClick={() => onToggleUnavailable(product.id, !product.unavailable)} className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${product.unavailable ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'}`}>
                      {product.unavailable ? 'Marcar disponível' : 'Indisponível'}
                    </button>
                  )}
                  <button type="button" onClick={() => onEdit(product)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />Editar
                  </button>
                  <button type="button" onClick={() => onToggleActive(product.id, !product.active)} className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {product.active ? 'Desativar' : 'Ativar'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
