import { useEffect, useRef, useState, type RefObject } from 'react';
import { Printer, Store, Truck, UserCheck, X } from 'lucide-react';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { FulfillmentType, OrderAddress, OrderDraft, PaymentMethod } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents } from '@/src/utils/currency';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';
import { FULFILLMENT_TYPE_LABELS, ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import type { OrderTotals } from '@/src/utils/orderMath';
import { buildDraftWhatsappSummaryInput } from '@/src/utils/whatsappSummary';
import { AddressFieldsSection } from './AddressFieldsSection';
import { CashChangePanel } from './CashChangePanel';
import { CopyRouteLinkButton } from './CopyRouteLinkButton';
import { OrderChannelPicker } from './OrderChannelPicker';
import { OrderDiscountAndTotals } from './OrderDiscountAndTotals';
import { WhatsappSummaryButton } from './WhatsappSummaryButton';

interface OrderCheckoutFormProps {
  draft: OrderDraft;
  zones: DeliveryZone[];
  totals: OrderTotals;
  storeSettings: StoreSettings | null;
  deliveryFirstFieldRef?: RefObject<HTMLInputElement | null>;
  streetInputRef?: RefObject<HTMLInputElement | null>;
  printOnSave: boolean;
  submitting: boolean;
  submitLabel?: string;
  error: string | null;
  pendingFeeZoneIds?: readonly string[];
  zoneFocusRef?: RefObject<(() => void) | null>;
  onUpdateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onSetFulfillmentType: (type: FulfillmentType) => void;
  onSetPaymentMethod: (method: PaymentMethod) => void;
  onTogglePrintOnSave: (checked: boolean) => void;
  onShiftTabToSearch?: () => void;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onApplyCustomerOrder?: (match: CustomerLookupResult) => void;
  onMarkZoneFeePending?: (zoneId: string) => void;
  onClearZoneFeePending?: (zoneId: string) => void;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
  onCancelEdit?: () => void;
  onSubmit: () => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';
const PAYMENTS: PaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo'];

const FULFILLMENT_OPTIONS: { type: FulfillmentType; Icon: typeof Truck }[] = [
  { type: 'delivery', Icon: Truck },
  { type: 'retirada', Icon: Store },
];

/** Formulário de modalidade (delivery/retirada), cliente, endereço, pagamento (resumo WhatsApp / troco) e finalização. */
export function OrderCheckoutForm(props: OrderCheckoutFormProps) {
  const { draft, zones, totals, storeSettings, deliveryFirstFieldRef, printOnSave, submitting, submitLabel, error } = props;
  const [cashFocusTrigger, setCashFocusTrigger] = useState(0);
  const [customerMatch, setCustomerMatch] = useState<CustomerLookupResult | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = useState<string | null>(null);
  const lookupTimerRef = useRef<number | null>(null);
  const lookupSeqRef = useRef(0);
  const lastAppliedPhoneRef = useRef<string | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const isPickup = draft.fulfillmentType === 'retirada';

  useEffect(() => () => {
    if (lookupTimerRef.current !== null) window.clearTimeout(lookupTimerRef.current);
  }, []);

  const handlePhoneChange = (value: string) => {
    props.onUpdateField('customerPhone', value);
    setAutoFilledNotice(null);
    if (lookupTimerRef.current !== null) {
      window.clearTimeout(lookupTimerRef.current);
      lookupTimerRef.current = null;
    }

    const digits = normalizePhoneDigits(value);
    if (!props.onLookupCustomerByPhone || !props.onApplyCustomerOrder || digits.length < 8) {
      setCustomerMatch(null);
      if (digits.length < 8) lastAppliedPhoneRef.current = null;
      return;
    }

    const seq = ++lookupSeqRef.current;
    lookupTimerRef.current = window.setTimeout(async () => {
      try {
        const match = await props.onLookupCustomerByPhone!(value);
        if (seq !== lookupSeqRef.current) return;
        if (!match) {
          setCustomerMatch(null);
          return;
        }
        const current = draftRef.current;
        const canAutoFill = !current.customerName.trim() && !current.address.street.trim();
        if (canAutoFill && lastAppliedPhoneRef.current !== digits) {
          lastAppliedPhoneRef.current = digits;
          props.onApplyCustomerOrder!(match);
          setCustomerMatch(null);
          setAutoFilledNotice(`Dados preenchidos do último pedido de ${match.customerName || 'cliente'}.`);
        } else if (lastAppliedPhoneRef.current !== digits) {
          setCustomerMatch(match);
        }
      } catch {
        if (seq === lookupSeqRef.current) setCustomerMatch(null);
      }
    }, 350);
  };

  const handleAcceptCustomerMatch = () => {
    if (!customerMatch || !props.onApplyCustomerOrder) return;
    lastAppliedPhoneRef.current = normalizePhoneDigits(draft.customerPhone);
    props.onApplyCustomerOrder(customerMatch);
    setAutoFilledNotice(`Dados preenchidos do último pedido de ${customerMatch.customerName || 'cliente'}.`);
    setCustomerMatch(null);
  };

  const handleSelectPayment = (method: PaymentMethod) => {
    props.onSetPaymentMethod(method);
    if (method === 'dinheiro') setCashFocusTrigger((prev) => prev + 1);
  };

  return (
    <section className="w-full max-w-full min-w-0 space-y-4 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <h2 className="text-base font-bold text-[#1E1916]">{isPickup ? 'Retirada e Pagamento' : 'Entrega e Pagamento'}</h2>

      <OrderChannelPicker
        value={draft.channel ?? 'loja'}
        onChange={(channel) => props.onUpdateField('channel', channel)}
      />

      {(draft.channel === '99' || draft.channel === 'ifood') && (
        <div>
          <label
            htmlFor="app-net-profit"
            className="mb-1 block text-xs font-semibold text-[#5C534E]"
          >
            Lucro presumido / repasse {ORDER_CHANNEL_LABELS[draft.channel]} (R$)
          </label>
          <input
            id="app-net-profit"
            type="text"
            inputMode="decimal"
            value={draft.appNetProfitText ?? ''}
            onChange={(e) => props.onUpdateField('appNetProfitText', e.target.value)}
            placeholder="Ex.: 32,50"
            className={INPUT_CLASS}
          />
        </div>
      )}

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

      <div className="space-y-2">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            ref={deliveryFirstFieldRef}
            type="text"
            maxLength={80}
            required={draft.paymentMethod === 'a_prazo'}
            value={draft.customerName}
            onChange={(e) => props.onUpdateField('customerName', e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && e.shiftKey && props.onShiftTabToSearch) {
                e.preventDefault();
                props.onShiftTabToSearch();
              }
            }}
            placeholder={draft.paymentMethod === 'a_prazo' ? 'Nome do cliente *' : 'Nome do cliente (opcional)'}
            className={INPUT_CLASS}
          />
          <input
            type="tel"
            maxLength={30}
            required={draft.paymentMethod === 'a_prazo'}
            value={draft.customerPhone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder={draft.paymentMethod === 'a_prazo' ? 'Telefone *' : 'Telefone (opcional)'}
            aria-label="Telefone"
            className={INPUT_CLASS}
          />
        </div>

        {autoFilledNotice && (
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
              {customerMatch.deliveryNotes && (
                <p className="mt-0.5 font-medium text-amber-800">
                  Obs. fixa: {customerMatch.deliveryNotes}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleAcceptCustomerMatch}
                className="min-h-[32px] rounded-lg bg-[#B73116] px-2.5 text-xs font-semibold text-white hover:bg-[#962610]"
              >
                Preencher
              </button>
              <button
                type="button"
                aria-label="Dispensar sugestão de cliente"
                onClick={() => setCustomerMatch(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C534E] hover:bg-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {(normalizePhoneDigits(draft.customerPhone).length >= 8 || Boolean(draft.customerDeliveryNotes?.trim())) && (
          <div>
            <label
              htmlFor="customer-fixed-notes"
              className="mb-1 block text-xs font-semibold text-[#5C534E]"
            >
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
                draft.customerDeliveryNotes?.trim()
                  ? 'border-amber-300 bg-amber-50/70 font-medium text-amber-950'
                  : 'border-[#E6E2DC] bg-[#FAF9F6]'
              }`}
            />
          </div>
        )}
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
          pendingFeeZoneIds={props.pendingFeeZoneIds}
          streetInputRef={props.streetInputRef}
          zoneFocusRef={props.zoneFocusRef}
          onUpdateAddress={props.onUpdateAddress}
          onSelectZone={props.onSelectZone}
          onUpdateCustomFee={(value) => props.onUpdateField('customFeeText', value)}
          onMarkZoneFeePending={props.onMarkZoneFeePending}
          onClearZoneFeePending={props.onClearZoneFeePending}
          onSaveZone={props.onSaveZone}
          onCreateZoneInline={props.onCreateZoneInline}
        />
      )}

      {!isPickup && draft.address.street.trim() && (
        <CopyRouteLinkButton
          address={draft.address}
          customerName={draft.customerName}
          paymentMethod={draft.paymentMethod}
          notes={[draft.customerDeliveryNotes?.trim(), draft.notes.trim()]
            .filter((note, idx, arr): note is string => Boolean(note) && arr.indexOf(note) === idx)
            .join(' · ')}
          className="w-full"
        />
      )}

      <div>
        <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-2">
          {PAYMENTS.map((method) => {
            const active = draft.paymentMethod === method;
            const spanFull = method === 'a_prazo';
            return (
              <button
                key={method}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectPayment(method)}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${spanFull ? 'col-span-2' : ''} ${active ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'}`}
              >
                {PAYMENT_METHOD_LABELS[method]}
              </button>
            );
          })}
        </div>
        {draft.paymentMethod === 'a_prazo' && (
          <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Para venda a prazo, preencha nome e telefone do cliente.
          </p>
        )}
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

      <div className={props.onCancelEdit ? 'flex flex-col-reverse gap-2 sm:flex-row' : undefined}>
        {props.onCancelEdit && (
          <button
            type="button"
            disabled={submitting}
            onClick={props.onCancelEdit}
            className="min-h-[48px] shrink-0 whitespace-nowrap rounded-xl border border-[#E6E2DC] bg-white px-4 text-sm font-semibold text-[#44403C] transition-colors hover:bg-[#F5F5F4] disabled:opacity-60"
          >
            Cancelar edição
          </button>
        )}
        <button
          type="button"
          disabled={submitting}
          onClick={props.onSubmit}
          className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white transition-colors hover:bg-[#962610] disabled:opacity-60 ${props.onCancelEdit ? 'w-full flex-1 sm:w-auto' : 'w-full'}`}
        >
          <span>{submitting ? 'Salvando pedido...' : `${submitLabel ?? 'Registrar pedido'} · ${formatCents(totals.totalCents)}`}</span>
          {!submitting && (
            <kbd className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white sm:inline">
              Ctrl+Enter
            </kbd>
          )}
        </button>
      </div>
    </section>
  );
}
