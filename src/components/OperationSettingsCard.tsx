import { useState, type FormEvent } from 'react';
import { Clock, Save } from 'lucide-react';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import {
  DEFAULT_BASE_PREP_MINUTES,
  DEFAULT_DELIVERY_MINUTES,
  DEFAULT_KITCHEN_CAPACITY_PER_MIN,
  DEFAULT_QUEUE_RESET_GAP_MINUTES,
} from '@/src/utils/prepTimeMath';

interface OperationSettingsCardProps {
  settings: StoreSettings | null;
  loading: boolean;
  error: string | null;
  canEdit: boolean;
  onSave: (input: StoreSettingsInput) => Promise<string | null>;
}

const parseOptionalNumber = (raw: string): number | null | 'invalid' => {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : 'invalid';
};

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none disabled:opacity-70';

/** Card de configuração do endereço da loja e parâmetros usados na previsão de preparo e entrega. */
export function OperationSettingsCard({ settings, loading, error, canEdit, onSave }: OperationSettingsCardProps) {
  const [storeAddress, setStoreAddress] = useState(settings?.storeAddress ?? '');
  const [basePrepText, setBasePrepText] = useState(settings?.basePrepMinutes !== undefined ? String(settings.basePrepMinutes) : '');
  const [capacityText, setCapacityText] = useState(settings?.kitchenCapacityPerMin !== undefined ? String(settings.kitchenCapacityPerMin) : '');
  const [defaultDeliveryText, setDefaultDeliveryText] = useState(settings?.defaultDeliveryMinutes !== undefined ? String(settings.defaultDeliveryMinutes) : '');
  const [queueResetGapText, setQueueResetGapText] = useState(settings?.queueResetGapMinutes !== undefined ? String(settings.queueResetGapMinutes) : '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    const basePrep = parseOptionalNumber(basePrepText);
    const capacity = parseOptionalNumber(capacityText);
    const delivery = parseOptionalNumber(defaultDeliveryText);
    const gap = parseOptionalNumber(queueResetGapText);

    if (basePrep === 'invalid' || (basePrep !== null && (basePrep < 0 || basePrep > 180 || !Number.isInteger(basePrep)))) {
      setFeedback({ type: 'err', text: 'Tempo base deve ser um número inteiro entre 0 e 180 minutos.' });
      return;
    }
    if (capacity === 'invalid' || (capacity !== null && (capacity <= 0 || capacity > 100))) {
      setFeedback({ type: 'err', text: 'Capacidade da cozinha deve ser maior que 0 e até 100 itens/min.' });
      return;
    }
    if (delivery === 'invalid' || (delivery !== null && (delivery < 1 || delivery > 240 || !Number.isInteger(delivery)))) {
      setFeedback({ type: 'err', text: 'Tempo padrão de entrega deve ser inteiro entre 1 e 240 minutos.' });
      return;
    }
    if (gap === 'invalid' || (gap !== null && (gap < 1 || gap > 240 || !Number.isInteger(gap)))) {
      setFeedback({ type: 'err', text: 'Intervalo para novo lote deve ser inteiro entre 1 e 240 minutos.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    const err = await onSave({
      pixKey: settings?.pixKey ?? '',
      pixMerchantName: settings?.pixMerchantName ?? '',
      pixMerchantCity: settings?.pixMerchantCity ?? '',
      storeAddress: storeAddress.trim(),
      basePrepMinutes: basePrep ?? undefined,
      kitchenCapacityPerMin: capacity ?? undefined,
      defaultDeliveryMinutes: delivery ?? undefined,
      queueResetGapMinutes: gap ?? undefined,
    });
    setSaving(false);
    setFeedback(err ? { type: 'err', text: err } : { type: 'ok', text: 'Parâmetros de tempo e endereço salvos.' });
  };

  if (loading) return null;

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Clock className="h-5 w-5 shrink-0 text-[#B73116]" />
        <h2 className="text-base font-bold text-[#1E1916]">Endereço e tempos de preparo/entrega</h2>
      </div>
      <p className="mt-1 text-xs text-[#5C534E]">
        Campos opcionais usados para calcular a previsão de espera e montar rotas no Google Maps. Deixe em branco para usar os padrões automáticos.
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="store-address" className="mb-1 block text-xs font-semibold text-[#5C534E]">Endereço da loja</label>
          <input id="store-address" type="text" maxLength={200} disabled={!canEdit} value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} placeholder="Ex.: Rua das Flores, 123, Centro - Cidade/UF" className={`${INPUT_CLASS} focus:ring-2 focus:ring-[#B73116]/30`} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="base-prep-min" className="mb-1 block text-xs font-semibold text-[#5C534E]">Tempo base de preparo (min)</label>
            <input id="base-prep-min" type="number" min={0} max={180} step={1} disabled={!canEdit} value={basePrepText} onChange={(e) => setBasePrepText(e.target.value)} placeholder={`Padrão: ${DEFAULT_BASE_PREP_MINUTES}`} className={`${INPUT_CLASS} font-mono`} />
          </div>
          <div>
            <label htmlFor="kitchen-capacity" className="mb-1 block text-xs font-semibold text-[#5C534E]">Capacidade da cozinha (itens/min)</label>
            <input id="kitchen-capacity" type="number" min={0.1} max={100} step="any" disabled={!canEdit} value={capacityText} onChange={(e) => setCapacityText(e.target.value)} placeholder={`Padrão: ${DEFAULT_KITCHEN_CAPACITY_PER_MIN}`} className={`${INPUT_CLASS} font-mono`} />
          </div>
          <div>
            <label htmlFor="default-delivery-min" className="mb-1 block text-xs font-semibold text-[#5C534E]">Tempo padrão de entrega (min)</label>
            <input id="default-delivery-min" type="number" min={1} max={240} step={1} disabled={!canEdit} value={defaultDeliveryText} onChange={(e) => setDefaultDeliveryText(e.target.value)} placeholder={`Padrão: ${DEFAULT_DELIVERY_MINUTES}`} className={`${INPUT_CLASS} font-mono`} />
          </div>
          <div>
            <label htmlFor="queue-reset-gap-min" className="mb-1 block text-xs font-semibold text-[#5C534E]">Intervalo entre pedidos p/ novo lote (min)</label>
            <input id="queue-reset-gap-min" type="number" min={1} max={240} step={1} disabled={!canEdit} value={queueResetGapText} onChange={(e) => setQueueResetGapText(e.target.value)} placeholder={`Padrão: ${DEFAULT_QUEUE_RESET_GAP_MINUTES}`} className={`${INPUT_CLASS} font-mono`} />
          </div>
        </div>
      </div>

      {(feedback || error) && (
        <p role={feedback?.type === 'ok' ? 'status' : 'alert'} className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${feedback?.type === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-[#FDF2EE] text-[#962610]'}`}>
          {feedback?.text ?? error}
        </p>
      )}
      {canEdit ? (
        <div className="mt-4 flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B73116] px-5 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60">
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar tempos e endereço'}
          </button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#78716C]">Somente administradores podem alterar estes parâmetros.</p>
      )}
    </form>
  );
}
