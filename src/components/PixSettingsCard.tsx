import { useState, type FormEvent } from 'react';
import { QrCode, Save } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';

interface PixSettingsCardProps {
  settings: StoreSettings | null;
  loading: boolean;
  error: string | null;
  canEdit: boolean;
  onSave: (input: StoreSettingsInput) => Promise<string | null>;
}

/** Card de configuração da chave Pix e recebedor incluídos no resumo de pedidos para WhatsApp. */
export function PixSettingsCard({ settings, loading, error, canEdit, onSave }: PixSettingsCardProps) {
  const pixKeyRef = useAutoFocus<HTMLInputElement>(canEdit && !loading);
  const [pixKey, setPixKey] = useState(settings?.pixKey ?? '');
  const [merchantName, setMerchantName] = useState(settings?.pixMerchantName ?? '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);
    const err = await onSave({
      pixKey,
      pixMerchantName: merchantName,
      pixMerchantCity: settings?.pixMerchantCity ?? '',
    });
    setSaving(false);
    if (err) {
      setFeedback({ type: 'err', text: err });
      return;
    }
    setFeedback({ type: 'ok', text: 'Chave Pix salva com sucesso.' });
  };

  if (loading) {
    return (
      <section className="rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
        <p className="text-sm text-[#5C534E]">Carregando configurações Pix...</p>
      </section>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <QrCode className="h-5 w-5 shrink-0 text-[#B73116]" />
        <h2 className="text-base font-bold text-[#1E1916]">Chave Pix</h2>
      </div>
      <p className="mt-1 text-xs text-[#5C534E]">
        Chave e recebedor incluídos automaticamente ao copiar o resumo para WhatsApp quando o pagamento for Pix.
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Chave Pix</label>
          <input
            ref={pixKeyRef}
            autoFocus={canEdit}
            type="text"
            maxLength={120}
            disabled={!canEdit}
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            placeholder="CPF, CNPJ, telefone, e-mail ou aleatória"
            className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none disabled:opacity-70"
          />
        </div>
        <div className="sm:col-span-5">
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome do recebedor (até 25)</label>
          <input
            type="text"
            maxLength={25}
            disabled={!canEdit}
            value={merchantName}
            onChange={(e) => setMerchantName(e.target.value)}
            placeholder="Ex.: Esfiha do Rubão"
            className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none disabled:opacity-70"
          />
        </div>
      </div>

      {(feedback || error) && (
        <p
          role={feedback?.type === 'ok' ? 'status' : 'alert'}
          className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${
            feedback?.type === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-[#FDF2EE] text-[#962610]'
          }`}
        >
          {feedback?.text ?? error}
        </p>
      )}

      {canEdit ? (
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B73116] px-5 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar chave Pix'}
          </button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#78716C]">Somente administradores podem alterar a chave Pix.</p>
      )}
    </form>
  );
}
