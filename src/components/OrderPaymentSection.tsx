import { AlertCircle, Lock } from 'lucide-react';
import type { CreditLookupState } from '@/src/hooks/useCustomerLookup';
import type { CustomerRecord } from '@/src/types/customer';
import type { OrderChannel, PaymentMethod } from '@/src/types/order';
import { ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

const PAYMENTS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo'];

interface OrderPaymentSectionProps {
  channel?: OrderChannel;
  paymentMethod: PaymentMethod;
  isCreditNameLocked: boolean;
  creditLookupState: CreditLookupState;
  registeredCreditCustomer: CustomerRecord | null;
  onSelectPayment: (method: PaymentMethod) => void;
}

/** Seletor de forma de pagamento (oculto em apps 99/iFood) com orientação contextual para vendas a prazo. */
export function OrderPaymentSection({
  channel = 'loja',
  paymentMethod,
  isCreditNameLocked,
  creditLookupState,
  registeredCreditCustomer,
  onSelectPayment,
}: OrderPaymentSectionProps) {
  if (channel === '99' || channel === 'ifood') {
    return (
      <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2.5 text-xs text-[#5C534E]">
        Forma de pagamento: <strong className="text-[#1E1916]">{ORDER_CHANNEL_LABELS[channel]}</strong> (definido automaticamente)
      </div>
    );
  }
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento</p>
      <div className="grid grid-cols-2 gap-2">
        {PAYMENTS.map((method) => {
          const active = paymentMethod === method;
          const spanFull = method === 'a_prazo';
          return (
            <button
              key={method}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPayment(method)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${spanFull ? 'col-span-2' : ''} ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}
            >
              {PAYMENT_METHOD_LABELS[method]}
            </button>
          );
        })}
      </div>

      {paymentMethod === 'a_prazo' && (
        isCreditNameLocked && registeredCreditCustomer ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
            <span>
              Cliente cadastrado: <strong>{registeredCreditCustomer.name}</strong> ({registeredCreditCustomer.phone}).
              O nome é mantido fixo e só pode ser editado em <strong>Cadastros &gt; Clientes</strong>.
            </span>
          </p>
        ) : creditLookupState === 'not_found' ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              Telefone não cadastrado. Ao registrar, será perguntado se deseja cadastrar como nova pessoa para pagamento a prazo.
            </span>
          </p>
        ) : creditLookupState === 'checking' ? (
          <p className="mt-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
            Verificando cadastro do cliente pelo telefone...
          </p>
        ) : (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Para venda a prazo, informe o telefone do cliente (referência do cadastro). Se não estiver cadastrado, confirmaremos antes de lançar.
          </p>
        )
      )}
    </div>
  );
}
