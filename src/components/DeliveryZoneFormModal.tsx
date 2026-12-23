import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';

interface DeliveryZoneFormModalProps {
  open: boolean;
  editingZone: DeliveryZone | null;
  onSave: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal de criação ou edição de taxa de entrega por bairro ou região. */
export function DeliveryZoneFormModal({ open, editingZone, onSave, onClose }: DeliveryZoneFormModalProps) {
  const neighborhoodRef = useAutoFocus<HTMLInputElement>(open);
  const [neighborhood, setNeighborhood] = useState(editingZone?.neighborhood ?? '');
  const [feeText, setFeeText] = useState(editingZone ? formatCentsToInput(editingZone.feeCents) : '');
  const [active, setActive] = useState(editingZone?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const feeCents = parseReaisToCents(feeText);
    if (feeCents === null) {
      setError('Informe uma taxa válida (ex.: 7,00 ou 0,00).');
      return;
    }
    setSaving(true);
    const result = await onSave({ neighborhood, feeCents, active }, editingZone?.id);
    setSaving(false);
    if (result) {
      setError(result);
      return;
    }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingZone ? 'Editar taxa' : 'Nova taxa de entrega'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Bairro ou região</label>
            <input ref={neighborhoodRef} autoFocus type="text" required maxLength={80} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Ex.: Centro" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Taxa de entrega (R$)</label>
            <input type="text" required inputMode="decimal" value={feeText} onChange={(e) => setFeeText(e.target.value)} placeholder="7,00" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
          </div>
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Bairro ativo para seleção
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>

        <div className="mt-5 flex gap-2.5">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
