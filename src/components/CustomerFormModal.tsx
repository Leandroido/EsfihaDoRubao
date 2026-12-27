import { Lock, X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import type { CustomerFormInput, CustomerRecord } from '@/src/types/customer';

interface CustomerFormModalProps {
  open: boolean;
  editingCustomer: CustomerRecord | null;
  onSave: (input: CustomerFormInput, editingPhoneKey?: string) => Promise<string | null>;
  onClose: () => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none';

/** Modal de criação ou edição de cliente cadastrado (telefone como referência única). */
export function CustomerFormModal({ open, editingCustomer, onSave, onClose }: CustomerFormModalProps) {
  const isEditing = Boolean(editingCustomer);
  const nameInputRef = useAutoFocus<HTMLInputElement>(open && isEditing);
  const phoneInputRef = useAutoFocus<HTMLInputElement>(open && !isEditing);
  const { fields, error, saving, updateField, handleSubmit } = useCustomerForm({
    open, editingCustomer, onSave, onClose,
  });

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">
            {isEditing ? 'Editar cliente' : 'Novo cliente'}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#5C534E]">
              <span>Telefone (referência do cadastro)</span>
              {isEditing && <Lock className="h-3 w-3 text-[#78716C]" />}
            </label>
            <input
              ref={phoneInputRef} type="tel" required readOnly={isEditing} maxLength={30}
              value={fields.phone} onChange={(e) => updateField('phone', e.target.value)}
              placeholder="Ex.: (12) 99999-8888"
              className={`${INPUT_CLASS} ${isEditing ? 'cursor-not-allowed bg-[#F0EEE8] text-[#5C534E]' : ''}`}
            />
            {isEditing && (
              <p className="mt-1 text-[11px] text-[#78716C]">
                Chave fixa do cadastro: {editingCustomer?.phoneKey}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome cadastrado *</label>
            <input
              ref={nameInputRef} type="text" required maxLength={80}
              value={fields.name} onChange={(e) => updateField('name', e.target.value)}
              placeholder="Ex.: João da Silva" className={INPUT_CLASS}
            />
            <p className="mt-1 text-[11px] text-[#78716C]">
              Em vendas a prazo, este nome é mantido automaticamente e só pode ser alterado aqui.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Rua</label>
              <input type="text" maxLength={120} value={fields.street} onChange={(e) => updateField('street', e.target.value)} placeholder="Opcional" className={INPUT_CLASS} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Número</label>
              <input type="text" maxLength={20} value={fields.number} onChange={(e) => updateField('number', e.target.value)} placeholder="Nº" className={INPUT_CLASS} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Bairro</label>
              <input type="text" maxLength={80} value={fields.neighborhood} onChange={(e) => updateField('neighborhood', e.target.value)} placeholder="Opcional" className={INPUT_CLASS} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Complemento</label>
              <input type="text" maxLength={120} value={fields.complement} onChange={(e) => updateField('complement', e.target.value)} placeholder="Apto, bloco..." className={INPUT_CLASS} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Taxa de entrega padrão (R$)</label>
            <input type="text" inputMode="decimal" value={fields.feeText} onChange={(e) => updateField('feeText', e.target.value)} placeholder="0,00" className={`${INPUT_CLASS} font-mono`} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Observação fixa de entrega</label>
            <textarea
              rows={2} maxLength={300} value={fields.deliveryNotes}
              onChange={(e) => updateField('deliveryNotes', e.target.value)}
              placeholder="Ex.: Portão azul, interfone quebrado..."
              className="w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3 text-sm text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none"
            />
          </div>

          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button" onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
          >
            Cancelar
          </button>
          <button
            type="submit" disabled={saving}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60"
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
