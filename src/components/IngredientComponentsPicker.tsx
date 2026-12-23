import { useState, type KeyboardEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Ingredient, IngredientUnit, ProductIngredient } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import {
  calculateCompositeIngredientUnitCostCents,
  calculateIngredientLineCostCents,
  calculateProductCostCents,
  parseQuantity,
} from '@/src/utils/ingredientMath';

interface IngredientComponentsPickerProps {
  availableIngredients: Ingredient[];
  excludeIngredientId?: string;
  selected: ProductIngredient[];
  yieldQuantity: number;
  unit: IngredientUnit;
  onChange: (next: ProductIngredient[]) => void;
}

/** Seletor de insumos simples que compõem um ingrediente composto e calculam seu custo por rendimento. */
export function IngredientComponentsPicker({
  availableIngredients,
  excludeIngredientId,
  selected,
  yieldQuantity,
  unit,
  onChange,
}: IngredientComponentsPickerProps) {
  const [selectedId, setSelectedId] = useState('');
  const [qtyText, setQtyText] = useState('1');
  const [inlineError, setInlineError] = useState<string | null>(null);

  const eligible = availableIngredients.filter((item) => item.active && !item.isComposite && item.id !== excludeIngredientId);
  const batchCostCents = calculateProductCostCents(selected);
  const unitCostCents = calculateCompositeIngredientUnitCostCents(selected, yieldQuantity);

  const handleAdd = () => {
    setInlineError(null);
    const target = eligible.find((item) => item.id === selectedId);
    if (!target) { setInlineError('Selecione um insumo.'); return; }
    const quantity = parseQuantity(qtyText);
    if (quantity === null) { setInlineError('Quantidade inválida.'); return; }
    const line: ProductIngredient = {
      ingredientId: target.id,
      ingredientName: target.name,
      unit: target.unit,
      quantity,
      unitCostCents: target.costCents,
      totalCostCents: calculateIngredientLineCostCents(target.costCents, quantity),
    };
    const idx = selected.findIndex((item) => item.ingredientId === line.ingredientId);
    onChange(idx >= 0 ? selected.map((item, i) => (i === idx ? line : item)) : [...selected, line]);
    setSelectedId('');
    setQtyText('1');
  };

  const handlePickerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    event.stopPropagation();
    handleAdd();
  };

  return (
    <div onKeyDown={handlePickerKeyDown} className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5C534E]">Insumos da receita</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[#5C534E] tabular-nums">Lote: {formatCents(batchCostCents)}</span>
          <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(unitCostCents)}/{unit}</span>
        </div>
      </div>

      {eligible.length === 0 ? (
        <p className="mt-2 text-xs text-[#78716C]">Cadastre insumos simples ativos para montar um ingrediente composto.</p>
      ) : (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Escolher insumo componente"
            className="min-h-[40px] flex-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none"
          >
            <option value="">Escolher insumo...</option>
            {eligible.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({formatCents(item.costCents)}/{item.unit})
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={qtyText}
              onChange={(e) => setQtyText(e.target.value)}
              placeholder="Qtd"
              aria-label="Quantidade do insumo componente"
              className="min-h-[40px] w-20 rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none"
            />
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
          {selected.map((item) => (
            <li key={item.ingredientId} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-[#1E1916]">{item.quantity} {item.unit} {item.ingredientName}</span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono font-semibold text-[#5C534E] tabular-nums">{formatCents(item.totalCostCents)}</span>
                <button type="button" aria-label={`Remover ${item.ingredientName}`} onClick={() => onChange(selected.filter((s) => s.ingredientId !== item.ingredientId))} className="rounded p-1 text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
