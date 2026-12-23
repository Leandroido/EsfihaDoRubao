import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import type { Ingredient, MeasurementUnit, PurchaseNoteInput, PurchaseNoteItem } from '@/src/types/catalog';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { getLocalDateIso } from '@/src/utils/date';
import { InlineNoteNewIngredientForm } from './InlineNoteNewIngredientForm';
import { PurchaseNoteItemsList, type DraftNoteRow } from './PurchaseNoteItemsList';

interface PurchaseNoteFormProps {
  ingredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  onSave: (input: PurchaseNoteInput) => Promise<string | null>;
}

/** Formulário de lançamento de nota de compra para atualizar vários ingredientes de uma vez. */
export function PurchaseNoteForm({ ingredients, measurementUnits = [], onSave }: PurchaseNoteFormProps) {
  const [noteDate, setNoteDate] = useState(() => getLocalDateIso());
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [newPriceText, setNewPriceText] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [rows, setRows] = useState<DraftNoteRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const simpleIngredients = ingredients.filter(
    (ing) => ing.active && !ing.isComposite && !rows.some((r) => !r.isNew && r.ingredientId === ing.id),
  );

  const handleSelectIngredient = (id: string) => {
    setSelectedId(id);
    const target = ingredients.find((i) => i.id === id);
    setNewPriceText(target ? formatCentsToInput(target.costCents) : '');
  };

  const handleAddExisting = () => {
    setError(null);
    setSuccessMessage(null);
    const target = simpleIngredients.find((i) => i.id === selectedId);
    if (!target) { setError('Selecione um ingrediente para incluir na nota.'); return; }
    const parsedCents = parseReaisToCents(newPriceText);
    if (parsedCents === null) { setError('Informe um novo preço válido.'); return; }
    setRows((prev) => [...prev, {
      localKey: target.id, ingredientId: target.id, ingredientName: target.name, unit: target.unit,
      previousCostCents: target.costCents, newCostCents: parsedCents, isNew: false, priceText: formatCentsToInput(parsedCents),
    }]);
    setSelectedId('');
    setNewPriceText('');
  };

  const handlePriceKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    handleAddExisting();
  };

  const handleAddNewItem = (item: PurchaseNoteItem) => {
    setError(null);
    setSuccessMessage(null);
    const key = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setRows((prev) => [...prev, { ...item, localKey: key, priceText: formatCentsToInput(item.newCostCents) }]);
    setShowNewForm(false);
  };

  const handleRowPriceChange = (localKey: string, text: string) => {
    const parsed = parseReaisToCents(text);
    setRows((prev) => prev.map((row) => (row.localKey === localKey ? { ...row, priceText: text, newCostCents: parsed ?? row.newCostCents } : row)));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    const invalidRow = rows.find((row) => parseReaisToCents(row.priceText) === null);
    if (invalidRow) { setError(`Preço inválido em "${invalidRow.ingredientName}".`); return; }
    const items: PurchaseNoteItem[] = rows.map((row) => ({
      ingredientId: row.ingredientId, ingredientName: row.ingredientName, unit: row.unit,
      previousCostCents: row.previousCostCents, newCostCents: parseReaisToCents(row.priceText) ?? row.newCostCents, isNew: row.isNew,
    }));
    setSaving(true);
    const err = await onSave({ noteDate, supplier, notes, items });
    setSaving(false);
    if (err) { setError(err); return; }
    setRows([]);
    setSupplier('');
    setNotes('');
    setSuccessMessage('Nota de compra lançada e preços atualizados!');
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#1E1916]">Lançar nota de compra</h2>
        <button type="button" onClick={() => setShowNewForm((prev) => !prev)} className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#B73116] hover:bg-[#FDF2EE]">
          <Plus className="h-3.5 w-3.5" />
          Novo ingrediente
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Data da nota</label>
          <input type="date" required value={noteDate} onChange={(e) => setNoteDate(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Fornecedor</label>
          <input type="text" maxLength={80} value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Ex.: Atacadão, Açougue..." className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Observações</label>
          <input type="text" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="NF ou detalhe da compra" className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <select value={selectedId} onChange={(e) => handleSelectIngredient(e.target.value)} aria-label="Selecionar ingrediente para nota" className="min-h-[42px] flex-1 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none">
          <option value="">Escolher ingrediente cadastrado...</option>
          {simpleIngredients.map((ing) => (
            <option key={ing.id} value={ing.id}>{ing.name} (atual: {formatCents(ing.costCents)}/{ing.unit})</option>
          ))}
        </select>
        <div className="flex gap-2">
          <input type="text" inputMode="decimal" value={newPriceText} onChange={(e) => setNewPriceText(e.target.value)} onKeyDown={handlePriceKeyDown} placeholder="Novo R$" aria-label="Novo preço unitário na nota" className="min-h-[42px] w-28 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
          <button type="button" onClick={handleAddExisting} className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-[#1E1916] px-3.5 text-xs font-semibold text-white hover:bg-[#44403C]">
            <Plus className="h-3.5 w-3.5" />
            Incluir
          </button>
        </div>
      </div>

      {showNewForm && <InlineNoteNewIngredientForm measurementUnits={measurementUnits} onAdd={handleAddNewItem} onCancel={() => setShowNewForm(false)} />}
      <PurchaseNoteItemsList rows={rows} onChangePrice={handleRowPriceChange} onRemove={(key) => setRows((prev) => prev.filter((r) => r.localKey !== key))} />

      {error && <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
      {successMessage && <p role="status" className="mt-3 rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#15803D]">{successMessage}</p>}

      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-[#B73116] px-4 text-xs font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
          {saving ? 'Salvando nota...' : 'Salvar nota e atualizar preços'}
        </button>
      </div>
    </form>
  );
}
