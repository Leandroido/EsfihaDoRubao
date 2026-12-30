import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { DeliveryRegion, DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { DEFAULT_DELIVERY_MINUTES } from '@/src/utils/prepTimeMath';

interface DeliveryZoneFormModalProps {
  open: boolean;
  editingZone: DeliveryZone | null;
  initialNeighborhood?: string;
  onSave: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onSavedZone?: (info: { id?: string; neighborhood: string }) => void;
  onClose: () => void;
}

const REGION_OPTIONS: Array<{ value: '' | DeliveryRegion; label: string }> = [
  { value: '', label: 'Não informada' },
  { value: 'centro', label: 'Centro' },
  { value: 'norte', label: 'Norte' },
  { value: 'sul', label: 'Sul' },
  { value: 'oeste', label: 'Oeste' },
];

/** Modal de criação ou edição de taxa de entrega por bairro ou região. */
export function DeliveryZoneFormModal({
  open,
  editingZone,
  initialNeighborhood = '',
  onSave,
  onCreateInline,
  onSavedZone,
  onClose,
}: DeliveryZoneFormModalProps) {
  const isQuickInline = Boolean(!editingZone && onCreateInline);
  const focusFeeFirst = Boolean(editingZone || initialNeighborhood.trim());
  const neighborhoodRef = useAutoFocus<HTMLInputElement>(open && !focusFeeFirst);
  const feeRef = useAutoFocus<HTMLInputElement>(open && focusFeeFirst);
  const [neighborhood, setNeighborhood] = useState(editingZone?.neighborhood ?? initialNeighborhood);
  const [feeText, setFeeText] = useState(editingZone ? formatCentsToInput(editingZone.feeCents) : '');
  const [minutesText, setMinutesText] = useState(editingZone?.estimatedDeliveryMinutes !== undefined ? String(editingZone.estimatedDeliveryMinutes) : '');
  const [region, setRegion] = useState<'' | DeliveryRegion>(editingZone?.region ?? '');
  const [active, setActive] = useState(editingZone?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNeighborhood(editingZone?.neighborhood ?? initialNeighborhood);
    setFeeText(editingZone ? formatCentsToInput(editingZone.feeCents) : '');
    setMinutesText(editingZone?.estimatedDeliveryMinutes !== undefined ? String(editingZone.estimatedDeliveryMinutes) : '');
    setRegion(editingZone?.region ?? '');
    setActive(editingZone?.active ?? true);
    setError(null);
  }, [open, editingZone, initialNeighborhood]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedNeighborhood = neighborhood.trim();
    if (trimmedNeighborhood.length < 2) { setError('Informe o nome do bairro ou região.'); return; }
    const feeCents = parseReaisToCents(feeText);
    if (feeCents === null) { setError('Informe uma taxa válida (ex.: 7,00 ou 0,00).'); return; }
    const trimmedMin = minutesText.trim();
    const estimatedDeliveryMinutes = trimmedMin ? Number(trimmedMin) : undefined;
    if (estimatedDeliveryMinutes !== undefined && (!Number.isInteger(estimatedDeliveryMinutes) || estimatedDeliveryMinutes < 1 || estimatedDeliveryMinutes > 240)) {
      setError('Tempo médio deve ser um número inteiro entre 1 e 240 minutos.'); return;
    }
    const payload: DeliveryZoneInput = {
      neighborhood: trimmedNeighborhood,
      feeCents,
      active,
      ...(estimatedDeliveryMinutes !== undefined ? { estimatedDeliveryMinutes } : {}),
      ...(region ? { region } : {}),
    };
    setSaving(true);
    setError(null);
    if (!editingZone && onCreateInline) {
      const created = await onCreateInline(payload);
      setSaving(false);
      if (created.error) { setError(created.error); return; }
      onSavedZone?.({ id: created.id, neighborhood: trimmedNeighborhood });
      onClose();
      return;
    }
    const result = await onSave(payload, editingZone?.id);
    setSaving(false);
    if (result) { setError(result); return; }
    onSavedZone?.({ id: editingZone?.id, neighborhood: trimmedNeighborhood });
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingZone ? 'Editar taxa' : 'Nova taxa de entrega'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Bairro ou região</label>
            <input ref={neighborhoodRef} type="text" required maxLength={80} value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} placeholder="Ex.: Centro" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Taxa de entrega (R$)</label>
            <input ref={feeRef} type="text" required inputMode="decimal" value={feeText} onChange={(e) => setFeeText(e.target.value)} placeholder="7,00" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
          </div>
          {!isQuickInline && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="zone-delivery-min" className="mb-1 block text-xs font-semibold text-[#5C534E]">Tempo médio de entrega (min)</label>
                <input id="zone-delivery-min" type="number" min={1} max={240} step={1} value={minutesText} onChange={(e) => setMinutesText(e.target.value)} placeholder={`Padrão: ${DEFAULT_DELIVERY_MINUTES}`} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
              </div>
              <div>
                <label htmlFor="zone-region" className="mb-1 block text-xs font-semibold text-[#5C534E]">Região/Sentido</label>
                <select id="zone-region" value={region} onChange={(e) => setRegion(e.target.value as '' | DeliveryRegion)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                  {REGION_OPTIONS.map((opt) => <option key={opt.value || 'none'} value={opt.value}>{opt.label}</option>)}
                </select>
              </div>
            </div>
          )}
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Bairro ativo para seleção
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>
        <div className="mt-5 flex gap-2.5">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">{saving ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
}
