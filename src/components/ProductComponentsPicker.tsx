import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Product, ProductComponent } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import {
  calculateCompositeCostCents,
  calculateIngredientLineCostCents,
  getProductIngredientCostCents,
  parseQuantity,
} from '@/src/utils/ingredientMath';

interface ProductComponentsPickerProps {
  availableProducts: Product[];
  excludeProductId?: string;
  selected: ProductComponent[];
  onChange: (next: ProductComponent[]) => void;
  onApplySuggestedPrice?: (priceCents: number) => void;
}

/** Seletor de produtos do cardápio para montar um produto composto com soma automática de custo e preço de referência. */
export function ProductComponentsPicker({
  availableProducts,
  excludeProductId,
  selected,
  onChange,
  onApplySuggestedPrice,
}: ProductComponentsPickerProps) {
  const [selectedId, setSelectedId] = useState('');
  const [qtyText, setQtyText] = useState('1');
  const [inlineError, setInlineError] = useState<string | null>(null);

  const productsById = new Map(availableProducts.map((p) => [p.id, p]));
  const eligible = availableProducts.filter((p) => p.active && !p.isComposite && p.id !== excludeProductId);
  const totalCostCents = calculateCompositeCostCents(selected);
  const referencePriceCents = selected.reduce((sum, item) => {
    const prod = productsById.get(item.productId);
    return sum + (prod ? Math.round(prod.priceCents * item.quantity) : 0);
  }, 0);

  const handleAdd = () => {
    setInlineError(null);
    const target = eligible.find((p) => p.id === selectedId);
    if (!target) { setInlineError('Selecione um produto.'); return; }
    const quantity = parseQuantity(qtyText);
    if (quantity === null || quantity > 999) { setInlineError('Quantidade inválida (1 a 999).'); return; }
    const unitCostCents = getProductIngredientCostCents(target) ?? 0;
    const line: ProductComponent = {
      productId: target.id,
      productName: target.name,
      quantity,
      unitCostCents,
      totalCostCents: calculateIngredientLineCostCents(unitCostCents, quantity),
    };
    const existingIdx = selected.findIndex((item) => item.productId === line.productId);
    onChange(existingIdx >= 0 ? selected.map((item, idx) => (idx === existingIdx ? line : item)) : [...selected, line]);
    setSelectedId('');
    setQtyText('1');
  };

  return (
    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5C534E]">Produtos que compõem o item</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#1E1916] tabular-nums">Custo: {formatCents(totalCostCents)}</span>
          {referencePriceCents > 0 && onApplySuggestedPrice && (
            <button
              type="button"
              onClick={() => onApplySuggestedPrice(referencePriceCents)}
              className="rounded-lg border border-[#B73116]/30 bg-white px-2 py-1 text-[11px] font-semibold text-[#B73116] hover:bg-[#FDF2EE]"
            >
              Usar soma ({formatCents(referencePriceCents)})
            </button>
          )}
        </div>
      </div>

      {eligible.length === 0 ? (
        <p className="mt-2 text-xs text-[#78716C]">Cadastre produtos simples ativos para montar um produto composto.</p>
      ) : (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Escolher produto componente"
            className="min-h-[40px] flex-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none"
          >
            <option value="">Escolher produto...</option>
            {eligible.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.code ? `${prod.code} · ` : ''}{prod.name} ({formatCents(prod.priceCents)})
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input type="text" inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)} placeholder="Qtd" aria-label="Quantidade do produto componente" className="min-h-[40px] w-20 rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none" />
            <button type="button" onClick={handleAdd} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#1E1916] px-3 text-xs font-semibold text-white hover:bg-[#44403C]">
              <Plus className="h-3.5 w-3.5" />
              Incluir
            </button>
          </div>
        </div>
      )}

      {inlineError && <p className="mt-1.5 text-xs font-medium text-[#962610]">{inlineError}</p>}

      {selected.length > 0 && (
        <ul className="mt-2.5 space-y-1.5 border-t border-[#E6E2DC] pt-2">
          {selected.map((item) => {
            const target = productsById.get(item.productId);
            const hasIngredientCost = target ? getProductIngredientCostCents(target) !== null : item.unitCostCents > 0;
            return (
              <li key={item.productId} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-[#1E1916]">{item.quantity}x {item.productName}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono font-semibold text-[#5C534E] tabular-nums">
                    {hasIngredientCost ? formatCents(item.totalCostCents) : 'Sem ingr.'}
                  </span>
                  <button type="button" aria-label={`Remover ${item.productName}`} onClick={() => onChange(selected.filter((s) => s.productId !== item.productId))} className="rounded p-1 text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                    <Trash2 className="h-3.5 w-3.5" />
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
