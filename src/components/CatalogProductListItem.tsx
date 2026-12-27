import { Pencil } from 'lucide-react';
import type { Product } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { calculateProductProfitCents, getProductIngredientCostCents } from '@/src/utils/ingredientMath';
import { PRODUCT_CATEGORY_LABELS } from '@/src/utils/orderFormat';

interface CatalogProductListItemProps {
  product: Product;
  productsById: Map<string, Product>;
  onEdit: (product: Product) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onToggleUnavailable: (id: string, unavailable: boolean) => void;
}

/** Linha individual de produto na lista de cadastros com código, custo, lucro e ações rápidas. */
export function CatalogProductListItem({ product, productsById, onEdit, onToggleActive, onToggleUnavailable }: CatalogProductListItemProps) {
  const costCents = getProductIngredientCostCents(product, productsById) ?? product.costCents ?? 0;
  const profitCents = calculateProductProfitCents(product, productsById);
  const compsSummary = product.isComposite && product.components?.length
    ? product.components.map((c) => `${c.quantity}x ${c.productName}`).join(', ')
    : '';

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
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
}
