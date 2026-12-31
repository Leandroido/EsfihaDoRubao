import { AlertCircle, Lock } from 'lucide-react';
import type { CreditLookupState } from '@/src/hooks/useCustomerLookup';
import { useRadioGroupNavigation } from '@/src/hooks/useRadioGroupNavigation';
import type { CustomerRecord } from '@/src/types/customer';
import type { OrderChannel, PaymentMethod } from '@/src/types/order';
import { ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

const PAYMENTS: readonly PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo'];

interface OrderPaymentSectionProps {
  channel?: OrderChannel;
  paymentMethod: PaymentMethod;
  isCreditNameLocked: boolean;
  creditLookupState: CreditLookupState;
  registeredCreditCustomer: CustomerRecord | null;
  onSelectPayment: (method: PaymentMethod, fromKeyboard?: boolean) => void;
}

/** Seletor de forma de pagamento (Loja ou apps 99/iFood) com navegação por setas e contexto a prazo. */
export function OrderPaymentSection({
  channel = 'loja',
  paymentMethod,
  isCreditNameLocked,
  creditLookupState,
  registeredCreditCustomer,
  onSelectPayment,
}: OrderPaymentSectionProps) {
  const isApp = channel === '99' || channel === 'ifood';
  const activeOptions: readonly PaymentMethod[] = isApp ? [channel, 'dinheiro'] : PAYMENTS;
  const { getItemProps } = useRadioGroupNavigation({
    options: activeOptions,
    selectedValue: paymentMethod,
    onSelect: onSelectPayment,
  });

  if (isApp) {
    const channelLabel = ORDER_CHANNEL_LABELS[channel];
    const options: { method: PaymentMethod; label: string }[] = [
      { method: channel, label: 'Pago pelo app' },
      { method: 'dinheiro', label: 'Dinheiro na entrega' },
    ];
    return (
      <div>
        <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de recebimento ({channelLabel})</p>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Forma de recebimento ${channelLabel}`}>
          {options.map(({ method, label }, index) => {
            const active = paymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                {...getItemProps(method, index)}
                onClick={() => onSelectPayment(method, false)}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-[#5C534E]">
          {paymentMethod === 'dinheiro'
            ? 'O motoboy cobrará em dinheiro usando o campo "Valor a cobrar do cliente".'
            : `Pago antecipadamente pelo ${channelLabel} (não cobrar na entrega).`}
        </p>
      </div>
    );
  }
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pagamento">
        {PAYMENTS.map((method, index) => {
          const active = paymentMethod === method;
          const spanFull = method === 'a_prazo';
          return (
            <button
              key={method}
              type="button"
              {...getItemProps(method, index)}
              onClick={() => onSelectPayment(method, false)}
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
