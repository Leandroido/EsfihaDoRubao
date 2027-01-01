import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { Ingredient, MeasurementUnit } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { filterIngredientsByQuery, hasExactIngredientName, type SelectedNoteIngredient } from '@/src/utils/purchaseNoteFormHelpers';
import { getAvailableUnitOptions } from '@/src/utils/unitConversion';

interface IngredientSearchInputProps {
  ingredients: Ingredient[];
  excludedIds: Set<string>;
  measurementUnits?: MeasurementUnit[];
  selected: SelectedNoteIngredient | null;
  onSelect: (item: SelectedNoteIngredient | null) => void;
}

/** Campo de busca sem acento para selecionar ingrediente ou cadastrar rapidamente pela unidade base. */
export function IngredientSearchInput({
  ingredients, excludedIds, measurementUnits = [], selected, onSelect,
}: IngredientSearchInputProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [newUnit, setNewUnit] = useState('kg');

  const unitOptions = useMemo(() => getAvailableUnitOptions(measurementUnits), [measurementUnits]);
  const filtered = useMemo(
    () => filterIngredientsByQuery(ingredients, query, excludedIds).slice(0, 20),
    [ingredients, query, excludedIds],
  );
  const trimmed = query.trim();
  const canQuickCreate = trimmed.length >= 2 && !hasExactIngredientName(ingredients, trimmed);

  const handleChooseExisting = (ing: Ingredient) => {
    onSelect({
      ingredientId: ing.id, ingredientName: ing.name, unit: ing.unit,
      previousCostCents: ing.costCents, lastBrand: ing.lastBrand, isNew: false,
    });
    setQuery('');
    setOpen(false);
    setCreatingUnit(false);
  };

  const handleConfirmQuickCreate = () => {
    if (!trimmed) return;
    onSelect({ ingredientId: '', ingredientName: trimmed, unit: newUnit, previousCostCents: null, isNew: true });
    setQuery('');
    setOpen(false);
    setCreatingUnit(false);
  };

  if (selected) {
    return (
      <div className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-[#B73116]/30 bg-[#FDF2EE]/50 px-3 py-2 text-xs">
        <div className="min-w-0">
          <span className="font-semibold text-[#1E1916]">{selected.ingredientName}</span>
          <span className="ml-1.5 font-mono text-[#5C534E]">({selected.unit})</span>
          {selected.isNew ? (
            <span className="ml-1.5 rounded bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B73116]">Novo</span>
          ) : (
            <span className="ml-1.5 text-[#5C534E]">· Atual: {formatCents(selected.previousCostCents ?? 0)}/{selected.unit}</span>
          )}
        </div>
        <button type="button" onClick={() => onSelect(null)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E2DC] bg-white px-2 py-1 text-[11px] font-semibold text-[#5C534E] hover:text-[#1E1916]">
          <X className="h-3 w-3" />
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
        <input
          type="text" role="combobox" aria-expanded={open} aria-label="Selecionar ingrediente para nota"
          value={query} onFocus={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setCreatingUnit(false); }}
          placeholder="Buscar ingrediente por nome ou marca..."
          className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-3 pl-8 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none"
        />
      </div>

      {open && (filtered.length > 0 || canQuickCreate) && (
        <div className="mt-1.5 rounded-xl border border-[#E6E2DC] bg-white p-1.5 shadow-sm">
          {filtered.length > 0 && (
            <ul className="max-h-48 divide-y divide-[#F0EEE8] overflow-y-auto">
              {filtered.map((ing) => (
                <li key={ing.id}>
                  <button type="button" onClick={() => handleChooseExisting(ing)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#FAF9F6]">
                    <span className="min-w-0 truncate font-medium text-[#1E1916]">
                      {ing.name}
                      {ing.lastBrand && <span className="ml-1.5 text-[11px] font-normal text-[#78716C]">· {ing.lastBrand}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#5C534E]">{formatCents(ing.costCents)}/{ing.unit}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {canQuickCreate && !creatingUnit && (
            <button type="button" onClick={() => setCreatingUnit(true)} className="mt-1 flex w-full items-center gap-1.5 rounded-lg border border-dashed border-[#B73116]/40 bg-[#FDF2EE]/60 px-2.5 py-2 text-left text-xs font-semibold text-[#B73116] hover:bg-[#FDF2EE]">
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>{`+ Cadastrar '${trimmed}'`}</span>
            </button>
          )}

          {canQuickCreate && creatingUnit && (
            <div className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] p-2 text-xs">
              <span className="font-semibold text-[#1E1916]">Unidade base de &ldquo;{trimmed}&rdquo;:</span>
              <select value={newUnit} onChange={(e) => setNewUnit(e.target.value)} aria-label="Unidade base do novo ingrediente" className="min-h-[34px] rounded-lg border border-[#E6E2DC] bg-white px-2 text-xs">
                {unitOptions.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
              </select>
              <button type="button" onClick={handleConfirmQuickCreate} className="min-h-[34px] rounded-lg bg-[#B73116] px-3 font-semibold text-white hover:bg-[#962610]">
                Confirmar
              </button>
              <button type="button" onClick={() => setCreatingUnit(false)} className="min-h-[34px] rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-semibold text-[#5C534E]">
                Cancelar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
