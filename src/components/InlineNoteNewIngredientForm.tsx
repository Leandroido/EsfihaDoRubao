import { useState, type KeyboardEvent } from 'react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { IngredientUnit, MeasurementUnit, PurchaseNoteItem } from '@/src/types/catalog';
import { parseReaisToCents } from '@/src/utils/currency';
import { getAvailableUnitOptions } from '@/src/utils/unitConversion';

interface InlineNoteNewIngredientFormProps {
  measurementUnits?: MeasurementUnit[];
  onAdd: (item: PurchaseNoteItem) => void;
  onCancel: () => void;
}

/** Mini-formulário inline na nota de compra para cadastrar e incluir um novo ingrediente. */
export function InlineNoteNewIngredientForm({ measurementUnits = [], onAdd, onCancel }: InlineNoteNewIngredientFormProps) {
  const unitOptions = getAvailableUnitOptions(measurementUnits);
  const nameRef = useAutoFocus<HTMLInputElement>(true);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<IngredientUnit>('kg');
  const [costText, setCostText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    setError(null);
    const trimmed = name.trim();
    if (trimmed.length < 2) { setError('Informe o nome (mínimo 2 caracteres).'); return; }
    const costCents = parseReaisToCents(costText);
    if (costCents === null) { setError('Informe um preço unitário válido.'); return; }
    onAdd({
      ingredientId: '',
      ingredientName: trimmed,
      unit,
      previousCostCents: null,
      newCostCents: costCents,
      isNew: true,
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' || event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    event.stopPropagation();
    handleConfirm();
  };

  return (
    <div onKeyDown={handleKeyDown} className="mt-2 space-y-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <p className="text-xs font-semibold text-[#1E1916]">Cadastrar novo ingrediente na nota</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          ref={nameRef}
          autoFocus
          type="text"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome (ex.: Requeijão)"
          aria-label="Nome do novo ingrediente na nota"
          className="min-h-[40px] rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none sm:col-span-1"
        />
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as IngredientUnit)}
          aria-label="Unidade do novo ingrediente na nota"
          className="min-h-[40px] rounded-lg border border-[#E6E2DC] bg-white px-2 text-xs focus:border-[#B73116] focus:outline-none"
        >
          {unitOptions.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
        </select>
        <input
          type="text"
          inputMode="decimal"
          value={costText}
          onChange={(e) => setCostText(e.target.value)}
          placeholder="Preço unitário R$"
          aria-label="Preço do novo ingrediente na nota"
          className="min-h-[40px] rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none"
        />
      </div>
      {error && <p role="alert" className="text-xs font-medium text-[#962610]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="min-h-[36px] rounded-lg border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
          Cancelar
        </button>
        <button type="button" onClick={handleConfirm} className="min-h-[36px] rounded-lg bg-[#B73116] px-3 text-xs font-semibold text-white hover:bg-[#962610]">
          Incluir na nota
        </button>
      </div>
    </div>
  );
}
