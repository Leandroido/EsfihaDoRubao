import { Minus, Plus } from 'lucide-react';
import type { Product } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { PRODUCT_CATEGORY_LABELS } from '@/src/utils/orderFormat';

interface CatalogPickerItemProps {
  product: Product;
  quantity: number;
  highlighted: boolean;
  itemRef: (el: HTMLLIElement | null) => void;
  onHighlight: () => void;
  onAdd: (product: Product) => void;
  onDecrement: (productId: string) => void;
}

/** Linha de item do seletor rápido de cardápio com destaque de teclado e bloqueio de indisponível. */
export function CatalogPickerItem({
  product,
  quantity,
  highlighted,
  itemRef,
  onHighlight,
  onAdd,
  onDecrement,
}: CatalogPickerItemProps) {
  const isUnavailable = Boolean(product.unavailable);

  return (
    <li
      ref={itemRef}
      onMouseEnter={onHighlight}
      className={`flex min-h-[58px] items-center justify-between gap-2 rounded-xl px-2 py-2 transition-colors ${
        highlighted ? 'bg-[#FDF2EE] ring-1 ring-[#B73116]/30' : ''
      } ${isUnavailable ? 'opacity-60' : ''}`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {product.code && (
            <span className="shrink-0 rounded bg-[#EAE8E1] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1E1916]">
              {product.code}
            </span>
          )}
          <p className={`truncate text-sm font-semibold ${isUnavailable ? 'text-[#78716C] line-through' : 'text-[#1E1916]'}`}>
            {product.name}
          </p>
          {isUnavailable && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
              Indisponível no momento
            </span>
          )}
        </div>
        <p className="text-xs text-[#5C534E]">
          <span>{PRODUCT_CATEGORY_LABELS[product.category]}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(product.priceCents)}</span>
          {product.isComposite && (product.components?.length ?? 0) > 0 && (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="text-[#78716C]">{product.components?.map((c) => `${c.quantity}x ${c.productName}`).join(', ')}</span>
            </>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {quantity > 0 && (
          <>
            <button
              type="button"
              aria-label={`Remover 1 ${product.name}`}
              onClick={() => onDecrement(product.id)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-white text-[#1E1916] hover:bg-[#F5F5F4]"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-6 text-center font-mono text-sm font-bold text-[#1E1916] tabular-nums">
              {quantity}
            </span>
          </>
        )}
        <button
          type="button"
          disabled={isUnavailable}
          aria-label={isUnavailable ? `${product.name} indisponível no momento` : `Adicionar ${product.name}`}
          onClick={() => { if (!isUnavailable) onAdd(product); }}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B73116] text-white hover:bg-[#962610] disabled:cursor-not-allowed disabled:bg-[#D6D3D1] disabled:text-[#78716C]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
