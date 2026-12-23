import { useState, type RefObject } from 'react';
import { Printer, Store, Truck } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import type { FulfillmentType, OrderAddress, OrderDraft, PaymentMethod } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents } from '@/src/utils/currency';
import { FULFILLMENT_TYPE_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import type { OrderTotals } from '@/src/utils/orderMath';
import { buildDraftWhatsappSummaryInput } from '@/src/utils/whatsappSummary';
import { AddressFieldsSection } from './AddressFieldsSection';
import { CashChangePanel } from './CashChangePanel';
import { OrderDiscountAndTotals } from './OrderDiscountAndTotals';
import { WhatsappSummaryButton } from './WhatsappSummaryButton';

interface OrderCheckoutFormProps {
  draft: OrderDraft;
  zones: DeliveryZone[];
  totals: OrderTotals;
  storeSettings: StoreSettings | null;
  deliveryFirstFieldRef?: RefObject<HTMLInputElement | null>;
  printOnSave: boolean;
  submitting: boolean;
  submitLabel?: string;
  error: string | null;
  onUpdateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string) => void;
  onSetFulfillmentType: (type: FulfillmentType) => void;
  onSetPaymentMethod: (method: PaymentMethod) => void;
  onTogglePrintOnSave: (checked: boolean) => void;
  onShiftTabToSearch?: () => void;
  onSubmit: () => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';
const PAYMENTS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito'];

const FULFILLMENT_OPTIONS: { type: FulfillmentType; Icon: typeof Truck }[] = [
  { type: 'delivery', Icon: Truck },
  { type: 'retirada', Icon: Store },
];

/** Formulário de modalidade (delivery/retirada), cliente, endereço, pagamento (resumo WhatsApp / troco) e finalização. */
export function OrderCheckoutForm(props: OrderCheckoutFormProps) {
  const { draft, zones, totals, storeSettings, deliveryFirstFieldRef, printOnSave, submitting, submitLabel, error } = props;
  const [cashFocusTrigger, setCashFocusTrigger] = useState(0);
  const isPickup = draft.fulfillmentType === 'retirada';

  const handleSelectPayment = (method: PaymentMethod) => {
    props.onSetPaymentMethod(method);
    if (method === 'dinheiro') setCashFocusTrigger((prev) => prev + 1);
  };

  return (
    <section className="w-full max-w-full min-w-0 space-y-4 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <h2 className="text-base font-bold text-[#1E1916]">{isPickup ? 'Retirada e Pagamento' : 'Entrega e Pagamento'}</h2>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de pedido">
        {FULFILLMENT_OPTIONS.map(({ type, Icon }) => {
          const active = draft.fulfillmentType === type;
          return (
            <button key={type} type="button" aria-pressed={active} onClick={() => props.onSetFulfillmentType(type)} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}>
              <Icon className="h-4 w-4 shrink-0" />
              {FULFILLMENT_TYPE_LABELS[type]}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <input
          ref={deliveryFirstFieldRef}
          type="text"
          maxLength={80}
          value={draft.customerName}
          onChange={(e) => props.onUpdateField('customerName', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && e.shiftKey && props.onShiftTabToSearch) {
              e.preventDefault();
              props.onShiftTabToSearch();
            }
          }}
          placeholder="Nome do cliente (opcional)"
          className={INPUT_CLASS}
        />
        <input type="tel" maxLength={30} value={draft.customerPhone} onChange={(e) => props.onUpdateField('customerPhone', e.target.value)} placeholder="Telefone (opcional)" className={INPUT_CLASS} />
      </div>

      {isPickup ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2.5 text-xs font-medium text-[#5C534E]">
          <Store className="h-4 w-4 shrink-0 text-[#B73116]" />
          <span>Retirada no balcão (sem taxa de entrega).</span>
        </div>
      ) : (
        <AddressFieldsSection
          address={draft.address}
          zones={zones}
          selectedZoneId={draft.selectedZoneId}
          customFeeText={draft.customFeeText}
          onUpdateAddress={props.onUpdateAddress}
          onSelectZone={props.onSelectZone}
          onUpdateCustomFee={(value) => props.onUpdateField('customFeeText', value)}
        />
      )}

      <div>
        <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENTS.map((method) => {
            const active = draft.paymentMethod === method;
            return (
              <button key={method} type="button" aria-pressed={active} onClick={() => handleSelectPayment(method)} className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}>
                {PAYMENT_METHOD_LABELS[method]}
              </button>
            );
          })}
        </div>
      </div>

      {draft.items.length > 0 && (
        <WhatsappSummaryButton
          summaryInput={buildDraftWhatsappSummaryInput(draft, totals, storeSettings?.pixKey, storeSettings?.pixMerchantName)}
        />
      )}

      {draft.paymentMethod === 'dinheiro' && (
        <CashChangePanel changeForText={draft.changeForText} changeDueCents={totals.changeDueCents} focusTrigger={cashFocusTrigger} onChange={(value) => props.onUpdateField('changeForText', value)} />
      )}

      <textarea rows={2} maxLength={300} value={draft.notes} onChange={(e) => props.onUpdateField('notes', e.target.value)} placeholder="Observação geral do pedido (opcional)" className="w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none" />

      <OrderDiscountAndTotals discountText={draft.discountText} isPickup={isPickup} totals={totals} onChangeDiscount={(value) => props.onUpdateField('discountText', value)} />

      <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
        <input type="checkbox" checked={printOnSave} onChange={(e) => props.onTogglePrintOnSave(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
        <Printer className="h-4 w-4 text-[#5C534E]" />
        Imprimir comanda logo após salvar
      </label>

      {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-sm font-medium text-[#962610]">{error}</p>}

      <button type="button" disabled={submitting} onClick={props.onSubmit} className="min-h-[48px] w-full rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60">
        {submitting ? 'Salvando pedido...' : `${submitLabel ?? 'Registrar pedido'} · ${formatCents(totals.totalCents)}`}
      </button>
    </section>
  );
}
