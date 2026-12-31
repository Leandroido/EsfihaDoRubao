import type { OrderChannel } from '@/src/types/order';
import { formatCurrencyMask } from '@/src/utils/currency';
import { ORDER_CHANNEL_LABELS } from '@/src/utils/orderFormat';

interface OrderAppFieldsProps {
  channel: Extract<OrderChannel, '99' | 'ifood'>;
  appNetProfitText: string;
  appCustomerPaidText: string;
  isCashOnDelivery?: boolean;
  inputClass: string;
  onChangeNetProfit: (value: string) => void;
  onChangeCustomerPaid: (value: string) => void;
}

/**
 * Campos financeiros específicos de pedidos via aplicativo (99 ou iFood):
 * repasse líquido da loja (total da venda = repasse) e valor pago/cobrado do cliente.
 */
export function OrderAppFields({
  channel,
  appNetProfitText,
  appCustomerPaidText,
  isCashOnDelivery = false,
  inputClass,
  onChangeNetProfit,
  onChangeCustomerPaid,
}: OrderAppFieldsProps) {
  const channelLabel = ORDER_CHANNEL_LABELS[channel];

  return (
    <div className="grid grid-cols-2 items-start gap-2.5 sm:gap-3">
      <div className="flex min-w-0 flex-col">
        <label htmlFor="app-net-profit" className="mb-1 block min-h-[2rem] text-xs font-semibold text-[#5C534E]">
          Valor presumido / repasse {channelLabel} (R$) <span className="text-[#B73116]">*</span>
        </label>
        <input
          id="app-net-profit"
          type="text"
          inputMode="numeric"
          required
          aria-required="true"
          value={appNetProfitText}
          onChange={(e) => onChangeNetProfit(formatCurrencyMask(e.target.value))}
          placeholder="0,00"
          className={`${inputClass} font-mono tabular-nums`}
        />
        <p className="mt-1 text-[11px] text-[#5C534E]">
          Obrigatório. Valor líquido contabilizado no faturamento da loja.
        </p>
      </div>

      <div className="flex min-w-0 flex-col">
        <label htmlFor="app-customer-paid" className="mb-1 block min-h-[2rem] text-xs font-semibold text-[#5C534E]">
          {isCashOnDelivery ? (
            <>Valor a cobrar do cliente (R$) <span className="text-[#B73116]">*</span></>
          ) : (
            <>Valor pago pelo cliente no app {channelLabel} (R$)</>
          )}
        </label>
        <input
          id="app-customer-paid"
          type="text"
          inputMode="numeric"
          required={isCashOnDelivery}
          aria-required={isCashOnDelivery || undefined}
          value={appCustomerPaidText}
          onChange={(e) => onChangeCustomerPaid(formatCurrencyMask(e.target.value))}
          placeholder="0,00"
          className={`${inputClass} font-mono tabular-nums`}
        />
        <p className="mt-1 text-[11px] text-[#5C534E]">
          {isCashOnDelivery
            ? 'Obrigatório. Usado na cobrança ao cliente e no cálculo do troco.'
            : 'Opcional. Aparece como total no resumo de WhatsApp e na comanda impressa.'}
        </p>
      </div>
    </div>
  );
}
