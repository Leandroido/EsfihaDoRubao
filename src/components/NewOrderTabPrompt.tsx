import { Plus, UserCheck, UserRound } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import { useNewOrderTabPrompt } from '@/src/hooks/useNewOrderTabPrompt';
import type { CustomerLookupResult } from '@/src/types/customer';

interface NewOrderTabPromptProps {
  variant: 'inline' | 'modal';
  nextNumber: number;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onConfirm: (customerName: string, customerPhone?: string, matchedCustomer?: CustomerLookupResult | null) => void;
  onCancel?: () => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';

/** Card inline ou modal para informar nome e telefone do cliente ao abrir uma nova aba de pedido. */
export function NewOrderTabPrompt({
  variant, nextNumber, onLookupCustomerByPhone, onConfirm, onCancel,
}: NewOrderTabPromptProps) {
  const nameInputRef = useAutoFocus<HTMLInputElement>(true);
  const { name, setName, phone, customerMatch, handlePhoneChange, handleSubmit } = useNewOrderTabPrompt({
    onLookupCustomerByPhone,
    onConfirm,
  });
  const fallbackLabel = `Pedido ${nextNumber}`;

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2EE] text-[#B73116]">
          <UserRound className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#1E1916]">
            {variant === 'inline' ? 'Abrir novo pedido' : 'Nova aba de pedido'}
          </h2>
          <p className="text-xs text-[#5C534E]">
            Se deixar em branco, será aberto como <strong>{fallbackLabel}</strong>.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="new-order-tab-customer" className="mb-1.5 block text-xs font-semibold text-[#5C534E]">
            Nome do cliente (opcional)
          </label>
          <input
            id="new-order-tab-customer" ref={nameInputRef} autoFocus type="text" maxLength={80}
            value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && onCancel) onCancel(); }}
            placeholder={`Ex.: Maria (${fallbackLabel})`} className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="new-order-tab-phone" className="mb-1.5 block text-xs font-semibold text-[#5C534E]">
            Telefone (opcional)
          </label>
          <input
            id="new-order-tab-phone" type="tel" maxLength={30}
            value={phone} onChange={(e) => handlePhoneChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && onCancel) onCancel(); }}
            placeholder="Ex.: (12) 99999-8888" className={INPUT_CLASS}
          />
        </div>

        {customerMatch && (
          <div role="status" className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="min-w-0">
              <p>
                Cliente encontrado: <strong>{customerMatch.customerName || 'Sem nome'}</strong>
                {customerMatch.address.street && ` · ${customerMatch.address.street}${customerMatch.address.number ? `, ${customerMatch.address.number}` : ''}`}
              </p>
              {customerMatch.deliveryNotes && (
                <p className="mt-0.5 text-amber-800">
                  Obs. fixa: <strong>{customerMatch.deliveryNotes}</strong>
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2.5">
        {variant === 'modal' && onCancel && (
          <button
            type="button" onClick={onCancel}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] bg-white px-4 text-sm font-semibold text-[#44403C] transition-colors hover:bg-[#FAF9F6]"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610]"
        >
          <Plus className="h-4 w-4" />
          Abrir pedido
        </button>
      </div>
    </form>
  );

  if (variant === 'modal') {
    return (
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        role="dialog" aria-modal="true" aria-label="Abrir nova aba de pedido"
      >
        <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">{formContent}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-6 w-full max-w-md rounded-2xl border border-[#E6E2DC] bg-white p-5 sm:p-6">
      {formContent}
    </div>
  );
}
