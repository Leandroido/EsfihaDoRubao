import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { MeasurementUnit, UnitConversion, UnitConversionInput } from '@/src/types/catalog';
import { formatConversionNumber, getAvailableUnitOptions, parsePositiveFactor } from '@/src/utils/unitConversion';

interface UnitConversionFormModalProps {
  open: boolean;
  editingConversion: UnitConversion | null;
  units: MeasurementUnit[];
  onSave: (input: UnitConversionInput, editingId?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal de criação ou edição de regra de conversão entre duas unidades (ex.: 1 kg = 1000 g). */
export function UnitConversionFormModal({ open, editingConversion, units, onSave, onClose }: UnitConversionFormModalProps) {
  const options = getAvailableUnitOptions(units);
  const [fromUnit, setFromUnit] = useState(editingConversion?.fromUnit ?? options[2]?.code ?? 'kg');
  const [toUnit, setToUnit] = useState(editingConversion?.toUnit ?? options[1]?.code ?? 'g');
  const [factorText, setFactorText] = useState(editingConversion ? String(editingConversion.factor).replace('.', ',') : '1000');
  const [active, setActive] = useState(editingConversion?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const previewFactor = parsePositiveFactor(factorText);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const factor = parsePositiveFactor(factorText);
    if (factor === null) {
      setError('Informe um fator válido maior que zero (ex.: 1000 ou 0,5).');
      return;
    }
    setSaving(true);
    const result = await onSave({ fromUnit, toUnit, factor, active }, editingConversion?.id);
    setSaving(false);
    if (result) {
      setError(result);
      return;
    }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">
            {editingConversion ? 'Editar conversão' : 'Nova conversão de medida'}
          </h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="conv-from" className="mb-1 block text-xs font-semibold text-[#5C534E]">De (1 unidade)</label>
              <select id="conv-from" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                {options.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="conv-to" className="mb-1 block text-xs font-semibold text-[#5C534E]">Para</label>
              <select id="conv-to" value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                {options.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="conv-factor" className="mb-1 block text-xs font-semibold text-[#5C534E]">Fator (quantos "{toUnit}" cabem em 1 "{fromUnit}")</label>
            <input
              id="conv-factor"
              type="text"
              inputMode="decimal"
              required
              value={factorText}
              onChange={(e) => setFactorText(e.target.value)}
              placeholder="Ex.: 1000"
              className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none"
            />
          </div>

          {previewFactor !== null && fromUnit !== toUnit && (
            <p className="rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
              Equivalência: <strong className="font-mono text-[#1E1916]">1 {fromUnit} = {formatConversionNumber(previewFactor)} {toUnit}</strong>
            </p>
          )}

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Conversão ativa
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>

        <div className="mt-5 flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
