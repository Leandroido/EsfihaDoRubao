import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Ingredient, IngredientInput, MeasurementUnit, ProductIngredient } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { calculateIngredientLineCostCents, calculateProductCostCents, parseQuantity } from '@/src/utils/ingredientMath';
import { InlineIngredientForm } from './InlineIngredientForm';

interface ProductIngredientsPickerProps {
  availableIngredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  selected: ProductIngredient[];
  onChange: (next: ProductIngredient[]) => void;
  onCreateIngredient: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
}

/** Seletor e cadastro rápido de ingredientes vinculados ao produto com soma automática de custo. */
export function ProductIngredientsPicker({ availableIngredients, measurementUnits = [], selected, onChange, onCreateIngredient }: ProductIngredientsPickerProps) {
  const [selectedId, setSelectedId] = useState('');
  const [qtyText, setQtyText] = useState('1');
  const [showNewForm, setShowNewForm] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const activeIngredients = availableIngredients.filter((ing) => ing.active);
  const totalCostCents = calculateProductCostCents(selected);

  const upsertLine = (line: ProductIngredient) => {
    const existingIdx = selected.findIndex((item) => item.ingredientId === line.ingredientId);
    if (existingIdx >= 0) {
      onChange(selected.map((item, idx) => (idx === existingIdx ? line : item)));
    } else {
      onChange([...selected, line]);
    }
  };

  const handleAdd = () => {
    setInlineError(null);
    const ingredient = activeIngredients.find((ing) => ing.id === selectedId);
    if (!ingredient) { setInlineError('Selecione um ingrediente.'); return; }
    const quantity = parseQuantity(qtyText);
    if (quantity === null) { setInlineError('Quantidade inválida.'); return; }
    upsertLine({
      ingredientId: ingredient.id,
      ingredientName: ingredient.name,
      unit: ingredient.unit,
      quantity,
      unitCostCents: ingredient.costCents,
      totalCostCents: calculateIngredientLineCostCents(ingredient.costCents, quantity),
    });
    setSelectedId('');
    setQtyText('1');
  };

  const handleCreatedInline = (line: ProductIngredient) => {
    upsertLine(line);
    setShowNewForm(false);
  };

  return (
    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5C534E]">Ingredientes e custo</p>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#1E1916] tabular-nums">
            Custo: {formatCents(totalCostCents)}
          </span>
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#B73116]/30 bg-white px-2 text-[11px] font-semibold text-[#B73116] hover:bg-[#FDF2EE]"
          >
            <Plus className="h-3 w-3" />
            {showNewForm ? 'Fechar' : 'Novo ingrediente'}
          </button>
        </div>
      </div>

      {showNewForm && (
        <InlineIngredientForm
          measurementUnits={measurementUnits}
          onCreate={onCreateIngredient}
          onCreated={handleCreatedInline}
          onCancel={() => setShowNewForm(false)}
        />
      )}

      {activeIngredients.length > 0 && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Escolher ingrediente"
            className="min-h-[40px] flex-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none"
          >
            <option value="">Escolher ingrediente...</option>
            {activeIngredients.map((ing) => (
              <option key={ing.id} value={ing.id}>
                {ing.name} ({formatCents(ing.costCents)}/{ing.unit})
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input type="text" inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)} placeholder="Qtd" aria-label="Quantidade do ingrediente" className="min-h-[40px] w-20 rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none" />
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
              <span className="truncate text-[#1E1916]">{item.quantity} {item.unit} · {item.ingredientName}</span>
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
