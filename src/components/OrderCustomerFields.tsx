import type { RefObject } from 'react';
import { AlertCircle, Lock, UserCheck, X } from 'lucide-react';
import type { CreditLookupState } from '@/src/hooks/useCustomerLookup';
import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { OrderDraft } from '@/src/types/order';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';

interface OrderCustomerFieldsProps {
  draft: OrderDraft;
  inputClass: string;
  nameInputRef?: RefObject<HTMLInputElement | null>;
  phoneInputRef?: RefObject<HTMLInputElement | null>;
  isCreditPayment: boolean;
  isCreditNameLocked: boolean;
  creditLookupState: CreditLookupState;
  registeredCreditCustomer: CustomerRecord | null;
  customerMatch: CustomerLookupResult | null;
  autoFilledNotice: string | null;
  onUpdateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  onPhoneChange: (value: string) => void;
  onAcceptCustomerMatch: () => void;
  onDismissCustomerMatch: () => void;
  onShiftTabToSearch?: () => void;
}

/** Campos de cliente (nome travado quando cadastrado a prazo, telefone, observação fixa e banners de status). */
export function OrderCustomerFields(props: OrderCustomerFieldsProps) {
  const { draft, inputClass, isCreditPayment, isCreditNameLocked, creditLookupState, registeredCreditCustomer, customerMatch, autoFilledNotice } = props;
  const showFixedNotes = normalizePhoneDigits(draft.customerPhone).length >= 8 || Boolean(draft.customerDeliveryNotes?.trim());

  return (
    <div className="space-y-2">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="relative">
          <input
            ref={props.nameInputRef}
            type="text"
            maxLength={80}
            required={isCreditPayment}
            readOnly={isCreditNameLocked}
            title={isCreditNameLocked ? 'Nome cadastrado fixo. Edite apenas em Cadastros > Clientes.' : undefined}
            value={isCreditNameLocked && registeredCreditCustomer ? registeredCreditCustomer.name.trim() : draft.customerName}
            onChange={(e) => { if (!isCreditNameLocked) props.onUpdateField('customerName', e.target.value); }}
            onKeyDown={(e) => { if (e.key === 'Tab' && e.shiftKey && props.onShiftTabToSearch) { e.preventDefault(); props.onShiftTabToSearch(); } }}
            placeholder={isCreditPayment ? 'Nome do cliente *' : 'Nome do cliente (opcional)'}
            className={`${inputClass} ${isCreditNameLocked ? 'cursor-not-allowed bg-[#F0EEE8] pr-9 font-semibold text-[#44403C]' : ''}`}
          />
          {isCreditNameLocked && (
            <Lock aria-label="Nome fixo do cadastro" className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
          )}
        </div>
        <input
          ref={props.phoneInputRef}
          type="tel"
          maxLength={30}
          required={isCreditPayment}
          value={draft.customerPhone}
          onChange={(e) => props.onPhoneChange(e.target.value)}
          placeholder={isCreditPayment ? 'Telefone *' : 'Telefone (opcional)'}
          aria-label="Telefone"
          className={inputClass}
        />
      </div>

      {isCreditPayment && creditLookupState === 'checking' && (
        <p role="status" className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
          Verificando cadastro pelo telefone...
        </p>
      )}

      {isCreditNameLocked && registeredCreditCustomer && (
        <p role="status" className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span>
            Cliente cadastrado: <strong>{registeredCreditCustomer.name}</strong> (nome fixo pelo telefone). Para editar o nome, acesse <strong>Cadastros &gt; Clientes</strong>.
          </span>
        </p>
      )}

      {isCreditPayment && creditLookupState === 'not_found' && (
        <p role="status" className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>
            Telefone não encontrado no cadastro de clientes. Ao registrar, será solicitado confirmar se é uma nova pessoa para pagamento a prazo.
          </span>
        </p>
      )}

      {autoFilledNotice && !isCreditNameLocked && (
        <p role="status" className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <UserCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{autoFilledNotice}</span>
        </p>
      )}

      {customerMatch && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E2DC] bg-[#FDF2EE] px-3 py-2 text-xs">
          <div className="min-w-0 flex-1 text-[#1E1916]">
            <p>
              Cliente encontrado: <strong>{customerMatch.customerName || 'Sem nome'}</strong>
              {customerMatch.address.street && ` · ${customerMatch.address.street}${customerMatch.address.number ? `, ${customerMatch.address.number}` : ''}`}
            </p>
            {customerMatch.deliveryNotes && <p className="mt-0.5 font-medium text-amber-800">Obs. fixa: {customerMatch.deliveryNotes}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={props.onAcceptCustomerMatch} className="min-h-[32px] rounded-lg bg-[#B73116] px-2.5 text-xs font-semibold text-white hover:bg-[#962610]">
              Preencher
            </button>
            <button type="button" aria-label="Dispensar sugestão de cliente" onClick={props.onDismissCustomerMatch} className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C534E] hover:bg-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {showFixedNotes && (
        <div>
          <label htmlFor="customer-fixed-notes" className="mb-1 block text-xs font-semibold text-[#5C534E]">
            Observação fixa do cliente (salva para próximos pedidos)
          </label>
          <input
            id="customer-fixed-notes"
            type="text"
            maxLength={300}
            value={draft.customerDeliveryNotes ?? ''}
            onChange={(e) => props.onUpdateField('customerDeliveryNotes', e.target.value)}
            placeholder="Ex.: Portão azul, interfone quebrado..."
            className={`min-h-[40px] w-full rounded-xl border px-3 text-xs text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none ${
              draft.customerDeliveryNotes?.trim() ? 'border-amber-300 bg-amber-50/70 font-medium text-amber-950' : 'border-[#E6E2DC] bg-[#FAF9F6]'
            }`}
          />
        </div>
      )}
    </div>
  );
}
