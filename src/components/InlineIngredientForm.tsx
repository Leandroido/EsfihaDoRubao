import { useState, type KeyboardEvent } from 'react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { IngredientInput, IngredientUnit, MeasurementUnit, ProductIngredient } from '@/src/types/catalog';
import { parseReaisToCents } from '@/src/utils/currency';
import { calculateIngredientLineCostCents, parseQuantity } from '@/src/utils/ingredientMath';
import { getAvailableUnitOptions } from '@/src/utils/unitConversion';

interface InlineIngredientFormProps {
  measurementUnits?: MeasurementUnit[];
  onCreate: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
  onCreated: (line: ProductIngredient) => void;
  onCancel: () => void;
}

/** Mini-formulário inline para cadastrar um ingrediente diretamente no cadastro do produto. */
export function InlineIngredientForm({ measurementUnits = [], onCreate, onCreated, onCancel }: InlineIngredientFormProps) {
  const unitOptions = getAvailableUnitOptions(measurementUnits);
  const nameRef = useAutoFocus<HTMLInputElement>(true);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<IngredientUnit>('un');
  const [costText, setCostText] = useState('');
  const [qtyText, setQtyText] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError(null);
    const costCents = parseReaisToCents(costText);
    if (costCents === null) { setError('Informe um custo válido (ex.: 1,20).'); return; }
    const quantity = parseQuantity(qtyText);
    if (quantity === null) { setError('Quantidade inválida.'); return; }

    setSaving(true);
    const res = await onCreate({ name, unit, costCents, active: true });
    setSaving(false);

    if (res.error || !res.id) {
      setError(res.error ?? 'Erro ao cadastrar ingrediente.');
      return;
    }

    onCreated({
      ingredientId: res.id,
      ingredientName: name.trim(),
      unit,
      quantity,
      unitCostCents: costCents,
      totalCostCents: calculateIngredientLineCostCents(costCents, quantity),
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter') return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    event.stopPropagation();
    if (!saving) void handleSave();
  };

  return (
    <div onKeyDown={handleKeyDown} className="mt-2 space-y-2 rounded-lg border border-[#E6E2DC] bg-white p-2.5">
      <p className="text-[11px] font-semibold text-[#1E1916]">Novo ingrediente rápido</p>
      <input
        ref={nameRef}
        autoFocus
        type="text"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome (ex.: Catupiry)"
        aria-label="Nome do novo ingrediente"
        className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-xs focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none"
      />
      <div className="grid grid-cols-3 gap-2">
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as IngredientUnit)}
          aria-label="Unidade do novo ingrediente"
          className="min-h-[38px] rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-1.5 text-xs focus:border-[#B73116] focus:outline-none"
        >
          {unitOptions.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
        </select>
        <input
          type="text"
          inputMode="decimal"
          value={costText}
          onChange={(e) => setCostText(e.target.value)}
          placeholder="Custo R$"
          aria-label="Preço de custo do novo ingrediente"
          className="min-h-[38px] rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2 font-mono text-xs focus:border-[#B73116] focus:bg-white focus:outline-none"
        />
        <input
          type="text"
          inputMode="decimal"
          value={qtyText}
          onChange={(e) => setQtyText(e.target.value)}
          placeholder="Qtd"
          aria-label="Quantidade usada no item"
          className="min-h-[38px] rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2 font-mono text-xs focus:border-[#B73116] focus:bg-white focus:outline-none"
        />
      </div>
      {error && <p role="alert" className="text-[11px] font-medium text-[#962610]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="min-h-[34px] rounded-lg border border-[#E6E2DC] px-2.5 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]">
          Cancelar
        </button>
        <button type="button" disabled={saving} onClick={() => void handleSave()} className="min-h-[34px] rounded-lg bg-[#B73116] px-3 text-xs font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
          {saving ? 'Salvando...' : 'Salvar e incluir'}
        </button>
      </div>
    </div>
  );
}
