import { useState, type MutableRefObject, type RefObject } from 'react';
import { Printer, Store, Truck } from 'lucide-react';
import { useCustomerLookup } from '@/src/hooks/useCustomerLookup';
import { useRadioGroupNavigation } from '@/src/hooks/useRadioGroupNavigation';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { FulfillmentType, OrderAddress, OrderDraft, OrderEtaInfo, PaymentMethod } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents, parseReaisToCents } from '@/src/utils/currency';
import { FULFILLMENT_TYPE_LABELS } from '@/src/utils/orderFormat';
import type { OrderTotals } from '@/src/utils/orderMath';
import { buildDraftWhatsappSummaryInput } from '@/src/utils/whatsappSummary';
import { AddressFieldsSection } from './AddressFieldsSection';
import { CashChangePanel } from './CashChangePanel';
import { CopyRouteLinkButton } from './CopyRouteLinkButton';
import { OrderAppFields } from './OrderAppFields';
import { OrderChannelPicker } from './OrderChannelPicker';
import { OrderCustomerFields } from './OrderCustomerFields';
import { OrderDiscountAndTotals } from './OrderDiscountAndTotals';
import { OrderPaymentSection } from './OrderPaymentSection';
import { WhatsappSummaryButton } from './WhatsappSummaryButton';

interface OrderCheckoutFormProps {
  draft: OrderDraft; zones: DeliveryZone[]; totals: OrderTotals; storeSettings: StoreSettings | null;
  discountTextOverride?: string; isAutoDiscount?: boolean; etaInfo?: OrderEtaInfo;
  deliveryFirstFieldRef?: RefObject<HTMLInputElement | null>; phoneInputRef?: RefObject<HTMLInputElement | null>; streetInputRef?: RefObject<HTMLInputElement | null>;
  printOnSave: boolean; submitting: boolean; submitDisabled?: boolean; submitLabel?: string; error: string | null;
  pendingFeeZoneIds?: readonly string[]; zoneFocusRef?: RefObject<(() => void) | null>; checkoutFirstFocusRef?: MutableRefObject<(() => void) | null>;
  onUpdateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onSetFulfillmentType: (type: FulfillmentType) => void; onSetPaymentMethod: (method: PaymentMethod) => void;
  onTogglePrintOnSave: (checked: boolean) => void; onShiftTabToSearch?: () => void;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onGetCustomerRecordByPhone?: (phone: string) => Promise<CustomerRecord | null>;
  onApplyCustomerOrder?: (match: CustomerLookupResult) => void;
  onMarkZoneFeePending?: (zoneId: string) => void; onClearZoneFeePending?: (zoneId: string) => void;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onCancelEdit?: () => void; onSubmit: () => void;
}

const INPUT_CLASS = 'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';
const FULFILLMENT_TYPES: readonly FulfillmentType[] = ['delivery', 'retirada'];
const FULFILLMENT_OPTIONS: { type: FulfillmentType; Icon: typeof Truck }[] = [{ type: 'delivery', Icon: Truck }, { type: 'retirada', Icon: Store }];

/** Formulário de modalidade (delivery/retirada), cliente, endereço, pagamento e finalização do pedido. */
export function OrderCheckoutForm(props: OrderCheckoutFormProps) {
  const { draft, zones, totals, storeSettings, printOnSave, submitting, submitLabel, error } = props;
  const [cashFocusTrigger, setCashFocusTrigger] = useState(0);
  const lookup = useCustomerLookup({
    draft, onUpdateField: props.onUpdateField, onLookupCustomerByPhone: props.onLookupCustomerByPhone,
    onGetCustomerRecordByPhone: props.onGetCustomerRecordByPhone, onApplyCustomerOrder: props.onApplyCustomerOrder,
  });
  const isPickup = draft.fulfillmentType === 'retirada', isAppChannel = draft.channel === '99' || draft.channel === 'ifood';
  const isAppCash = isAppChannel && draft.paymentMethod === 'dinheiro';
  const appCustomerPaidCents = isAppChannel && (draft.appCustomerPaidText ?? '').trim() ? parseReaisToCents(draft.appCustomerPaidText ?? '') : null;
  const displayedTotalCents = (isAppChannel ? parseReaisToCents(draft.appNetProfitText ?? '') : null) ?? totals.totalCents;
  const routeNotes = [draft.customerDeliveryNotes?.trim(), draft.notes.trim()]
    .filter((note, idx, arr): note is string => Boolean(note) && arr.indexOf(note) === idx).join(' · ');

  const { getItemProps: getFulfillmentProps } = useRadioGroupNavigation({ options: FULFILLMENT_TYPES, selectedValue: draft.fulfillmentType, onSelect: props.onSetFulfillmentType });
  const handleSelectPayment = (method: PaymentMethod, fromKeyboard?: boolean) => {
    props.onSetPaymentMethod(method);
    if (method === 'dinheiro' && !fromKeyboard) setCashFocusTrigger((prev) => prev + 1);
  };

  return (
    <section className="w-full max-w-full min-w-0 space-y-4 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <h2 className="text-base font-bold text-[#1E1916]">{isPickup ? 'Retirada e Pagamento' : 'Entrega e Pagamento'}</h2>
      <OrderChannelPicker value={draft.channel ?? 'loja'} onChange={(channel) => props.onUpdateField('channel', channel)} onShiftTabToSearch={props.onShiftTabToSearch} focusFirstRef={props.checkoutFirstFocusRef} />
      <OrderPaymentSection
        channel={draft.channel} paymentMethod={draft.paymentMethod} isCreditNameLocked={lookup.isCreditNameLocked}
        creditLookupState={lookup.creditLookupState} registeredCreditCustomer={lookup.registeredCreditCustomer}
        onSelectPayment={handleSelectPayment}
      />
      {(draft.channel === '99' || draft.channel === 'ifood') && (
        <OrderAppFields channel={draft.channel} appNetProfitText={draft.appNetProfitText ?? ''} appCustomerPaidText={draft.appCustomerPaidText ?? ''} isCashOnDelivery={isAppCash} inputClass={INPUT_CLASS} onChangeNetProfit={(value) => props.onUpdateField('appNetProfitText', value)} onChangeCustomerPaid={(value) => props.onUpdateField('appCustomerPaidText', value)} />
      )}
      {draft.paymentMethod === 'dinheiro' && (
        <CashChangePanel changeForText={draft.changeForText} changeDueCents={totals.changeDueCents} chargeAmountCents={isAppCash ? (appCustomerPaidCents ?? 0) : undefined} focusTrigger={cashFocusTrigger} onChange={(v) => props.onUpdateField('changeForText', v)} />
      )}

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de pedido">
        {FULFILLMENT_OPTIONS.map(({ type, Icon }, index) => {
          const active = draft.fulfillmentType === type;
          return (
            <button key={type} type="button" {...getFulfillmentProps(type, index)} onClick={() => props.onSetFulfillmentType(type)} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}>
              <Icon className="h-4 w-4 shrink-0" />
              {FULFILLMENT_TYPE_LABELS[type]}
            </button>
          );
        })}
      </div>

      <OrderCustomerFields
        draft={draft} inputClass={INPUT_CLASS} nameInputRef={props.deliveryFirstFieldRef} phoneInputRef={props.phoneInputRef}
        isCreditPayment={lookup.isCreditPayment} isCreditNameLocked={lookup.isCreditNameLocked}
        creditLookupState={lookup.creditLookupState} registeredCreditCustomer={lookup.registeredCreditCustomer}
        customerMatch={lookup.customerMatch} autoFilledNotice={lookup.autoFilledNotice}
        onUpdateField={props.onUpdateField} onPhoneChange={lookup.handlePhoneChange}
        onAcceptCustomerMatch={lookup.acceptCustomerMatch} onDismissCustomerMatch={lookup.dismissCustomerMatch}
      />

      {isPickup ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2.5 text-xs font-medium text-[#5C534E]">
          <Store className="h-4 w-4 shrink-0 text-[#B73116]" /><span>Retirada no balcão (sem taxa de entrega).</span>
        </div>
      ) : (
        <AddressFieldsSection
          address={draft.address} zones={zones} selectedZoneId={draft.selectedZoneId} customFeeText={draft.customFeeText}
          pendingFeeZoneIds={props.pendingFeeZoneIds} streetInputRef={props.streetInputRef} zoneFocusRef={props.zoneFocusRef}
          onUpdateAddress={props.onUpdateAddress} onSelectZone={props.onSelectZone} onUpdateCustomFee={(v) => props.onUpdateField('customFeeText', v)}
          onMarkZoneFeePending={props.onMarkZoneFeePending} onClearZoneFeePending={props.onClearZoneFeePending}
          onSaveZone={props.onSaveZone} onCreateZoneInline={props.onCreateZoneInline}
        />
      )}

      {!isPickup && draft.address.street.trim() && (
        <CopyRouteLinkButton address={draft.address} customerName={draft.customerName} channel={draft.channel} paymentMethod={draft.paymentMethod} totalCents={displayedTotalCents} appCustomerPaidCents={appCustomerPaidCents ?? undefined} changeForCents={draft.paymentMethod === 'dinheiro' && draft.changeForText.trim() ? parseReaisToCents(draft.changeForText) : null} changeDueCents={totals.changeDueCents} notes={routeNotes} className="w-full" />
      )}

      {draft.items.length > 0 && <WhatsappSummaryButton summaryInput={buildDraftWhatsappSummaryInput(draft, totals, storeSettings?.pixKey, storeSettings?.pixMerchantName)} />}
      <textarea rows={2} maxLength={300} value={draft.notes} onChange={(e) => props.onUpdateField('notes', e.target.value)} placeholder="Observação geral do pedido (opcional)" className="w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none" />
      <OrderDiscountAndTotals discountText={props.discountTextOverride ?? draft.discountText} isAutoDiscount={props.isAutoDiscount} isPickup={isPickup} totals={totals} displayTotalCents={displayedTotalCents} hasItems={draft.items.length > 0} etaInfo={props.etaInfo} onChangeDiscount={(v) => props.onUpdateField('discountText', v)} />

      <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
        <input type="checkbox" checked={printOnSave} onChange={(e) => props.onTogglePrintOnSave(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
        <Printer className="h-4 w-4 text-[#5C534E]" />
        Imprimir comanda logo após salvar
      </label>

      {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-sm font-medium text-[#962610]">{error}</p>}

      <div className={props.onCancelEdit ? 'flex flex-col-reverse gap-2 sm:flex-row' : undefined}>
        {props.onCancelEdit && (
          <button type="button" disabled={submitting} onClick={props.onCancelEdit} className="min-h-[48px] shrink-0 whitespace-nowrap rounded-xl border border-[#E6E2DC] bg-white px-4 text-sm font-semibold text-[#44403C] transition-colors hover:bg-[#F5F5F4] disabled:opacity-60">
            Cancelar edição
          </button>
        )}
        <button type="button" disabled={submitting || props.submitDisabled} onClick={props.onSubmit} className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60 ${props.onCancelEdit ? 'w-full flex-1 sm:w-auto' : 'w-full'}`}>
          <span>{submitting ? 'Salvando pedido...' : `${submitLabel ?? 'Registrar pedido'} · ${formatCents(displayedTotalCents)}`}</span>
          {!submitting && <kbd className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white sm:inline">Ctrl+Enter</kbd>}
        </button>
      </div>
    </section>
  );
}
