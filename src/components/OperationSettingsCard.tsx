import { useState, type FormEvent } from 'react';
import { Clock, Save } from 'lucide-react';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import {
  DEFAULT_DELIVERY_MINUTES,
  DEFAULT_ESFIHAS_PER_TRAY,
  DEFAULT_OVEN_BAKE_MINUTES,
  DEFAULT_OVEN_TRAY_CAPACITY,
  DEFAULT_PACKAGING_MINUTES,
  DEFAULT_PREP_STAFF_COUNT,
  DEFAULT_QUEUE_RESET_GAP_MINUTES,
  DEFAULT_TRAY_PREP_MINUTES,
} from '@/src/utils/prepTimeMath';

interface OperationSettingsCardProps {
  settings: StoreSettings | null;
  loading: boolean;
  error: string | null;
  canEdit: boolean;
  onSave: (input: StoreSettingsInput) => Promise<string | null>;
}

type FieldKey =
  | 'esfihasPerTray' | 'ovenTrayCapacity' | 'trayPrepMinutes' | 'prepStaffCount'
  | 'ovenBakeMinutes' | 'packagingMinutes' | 'defaultDeliveryMinutes' | 'queueResetGapMinutes';

interface FieldSpec {
  key: FieldKey; id: string; label: string; min: number; max: number; fallback: number; group: 'kitchen' | 'delivery';
}

const FIELD_SPECS: readonly FieldSpec[] = [
  { key: 'esfihasPerTray', id: 'esfihas-per-tray', label: 'Esfirras por forma', min: 1, max: 100, fallback: DEFAULT_ESFIHAS_PER_TRAY, group: 'kitchen' },
  { key: 'ovenTrayCapacity', id: 'oven-tray-capacity', label: 'Formas simultâneas no forno', min: 1, max: 50, fallback: DEFAULT_OVEN_TRAY_CAPACITY, group: 'kitchen' },
  { key: 'trayPrepMinutes', id: 'tray-prep-min', label: 'Bancada por forma (min)', min: 1, max: 180, fallback: DEFAULT_TRAY_PREP_MINUTES, group: 'kitchen' },
  { key: 'prepStaffCount', id: 'prep-staff-count', label: 'Pessoas na bancada', min: 1, max: 20, fallback: DEFAULT_PREP_STAFF_COUNT, group: 'kitchen' },
  { key: 'ovenBakeMinutes', id: 'oven-bake-min', label: 'Tempo de forno (min)', min: 1, max: 120, fallback: DEFAULT_OVEN_BAKE_MINUTES, group: 'kitchen' },
  { key: 'packagingMinutes', id: 'packaging-min', label: 'Tempo de embalagem (min)', min: 0, max: 60, fallback: DEFAULT_PACKAGING_MINUTES, group: 'kitchen' },
  { key: 'defaultDeliveryMinutes', id: 'default-delivery-min', label: 'Tempo padrão de entrega (min)', min: 1, max: 240, fallback: DEFAULT_DELIVERY_MINUTES, group: 'delivery' },
  { key: 'queueResetGapMinutes', id: 'queue-reset-gap-min', label: 'Intervalo entre pedidos p/ novo lote (min)', min: 1, max: 240, fallback: DEFAULT_QUEUE_RESET_GAP_MINUTES, group: 'delivery' },
];

const parseOptionalInt = (raw: string): number | null | 'invalid' => {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && Number.isInteger(num) ? num : 'invalid';
};

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none disabled:opacity-70';

const buildInitialValues = (settings: StoreSettings | null): Record<FieldKey, string> => {
  const out = {} as Record<FieldKey, string>;
  for (const spec of FIELD_SPECS) out[spec.key] = settings?.[spec.key] !== undefined ? String(settings[spec.key]) : '';
  return out;
};

/** Card de configuração do endereço da loja e parâmetros usados na previsão de cozinha e entrega. */
export function OperationSettingsCard({ settings, loading, error, canEdit, onSave }: OperationSettingsCardProps) {
  const [storeAddress, setStoreAddress] = useState(settings?.storeAddress ?? '');
  const [values, setValues] = useState<Record<FieldKey, string>>(() => buildInitialValues(settings));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    const parsed: Partial<Record<FieldKey, number>> = {};
    for (const spec of FIELD_SPECS) {
      const value = parseOptionalInt(values[spec.key]);
      if (value === 'invalid' || (value !== null && (value < spec.min || value > spec.max))) {
        setFeedback({ type: 'err', text: `${spec.label} deve ser um número inteiro entre ${spec.min} e ${spec.max}.` });
        return;
      }
      if (value !== null) parsed[spec.key] = value;
    }

    setSaving(true);
    setFeedback(null);
    const err = await onSave({
      pixKey: settings?.pixKey ?? '',
      pixMerchantName: settings?.pixMerchantName ?? '',
      pixMerchantCity: settings?.pixMerchantCity ?? '',
      storeAddress: storeAddress.trim(),
      ...parsed,
    });
    setSaving(false);
    setFeedback(err ? { type: 'err', text: err } : { type: 'ok', text: 'Parâmetros de tempo e endereço salvos.' });
  };

  if (loading) return null;

  const renderField = (spec: FieldSpec) => (
    <div key={spec.key}>
      <label htmlFor={spec.id} className="mb-1 block text-xs font-semibold text-[#5C534E]">{spec.label}</label>
      <input
        id={spec.id} type="number" min={spec.min} max={spec.max} step={1} disabled={!canEdit}
        value={values[spec.key]} onChange={(e) => setValues((prev) => ({ ...prev, [spec.key]: e.target.value }))}
        placeholder={`Padrão: ${spec.fallback}`} className={`${INPUT_CLASS} font-mono`}
      />
    </div>
  );

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Clock className="h-5 w-5 shrink-0 text-[#B73116]" />
        <h2 className="text-base font-bold text-[#1E1916]">Endereço e tempos de cozinha/entrega</h2>
      </div>
      <p className="mt-1 text-xs text-[#5C534E]">
        Campos opcionais para estimar o preparo na cozinha (formas, bancada, forno e embalagem) e a entrega por bairro. Deixe em branco para usar os padrões.
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="store-address" className="mb-1 block text-xs font-semibold text-[#5C534E]">Endereço da loja</label>
          <input id="store-address" type="text" maxLength={200} disabled={!canEdit} value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} placeholder="Ex.: Rua das Flores, 123, Centro - Cidade/UF" className={`${INPUT_CLASS} focus:ring-2 focus:ring-[#B73116]/30`} />
        </div>
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#78716C]">Cozinha e forno</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{FIELD_SPECS.filter((f) => f.group === 'kitchen').map(renderField)}</div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#78716C]">Entrega e lote</p>
          <div className="grid gap-3 sm:grid-cols-2">{FIELD_SPECS.filter((f) => f.group === 'delivery').map(renderField)}</div>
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
