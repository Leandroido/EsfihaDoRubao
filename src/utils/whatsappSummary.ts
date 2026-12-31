import type { FulfillmentType, OrderAddress, OrderChannel, OrderDraft, OrderItem, PaymentMethod } from '@/src/types/order';
import { formatCents, parseReaisToCents } from './currency';
import { formatAddressLine, ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from './orderFormat';
import { calculateItemSubtotalCents, isAppOrderChannel, type OrderTotals } from './orderMath';
import { detectPixKeyType } from './pixKeyUtils';

export { detectPixKeyType } from './pixKeyUtils';

/** Dados necessários para montar o texto de resumo do pedido para WhatsApp. */
export interface WhatsappSummaryInput {
  orderNumber?: string;
  customerName?: string;
  channel?: OrderChannel;
  fulfillmentType: FulfillmentType;
  address: OrderAddress;
  items: readonly OrderItem[];
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  appCustomerPaidCents?: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  changeDueCents: number;
  notes?: string;
  pixKey?: string;
  pixMerchantName?: string;
}

function formatSummaryItem(item: OrderItem, hideValues: boolean): string[] {
  const itemTotal = calculateItemSubtotalCents(item);
  const priceLabel = item.isGift || itemTotal === 0 ? `Brinde (${formatCents(0)})` : formatCents(itemTotal);
  const lines = [hideValues ? `- ${item.quantity}x ${item.productName}` : `- ${item.quantity}x ${item.productName} — ${priceLabel}`];
  if (item.notes.trim()) lines.push(`  Obs: ${item.notes.trim()}`);
  return lines;
}

function formatPaymentLines(input: WhatsappSummaryInput, isApp: boolean): string[] {
  const isAppCash = isAppOrderChannel(input.channel) && input.paymentMethod === 'dinheiro';
  const methodLabel = isAppOrderChannel(input.channel)
    ? (isAppCash ? `${ORDER_CHANNEL_LABELS[input.channel]} (Dinheiro na entrega)` : ORDER_CHANNEL_LABELS[input.channel])
    : PAYMENT_METHOD_LABELS[input.paymentMethod];
  if ((!isApp || isAppCash) && input.paymentMethod === 'dinheiro' && input.changeForCents !== null) {
    return [`Forma de pagamento: ${methodLabel} (troco para ${formatCents(input.changeForCents)} · levar ${formatCents(input.changeDueCents)})`];
  }
  const lines = [`Forma de pagamento: ${methodLabel}`];
  if (!isApp && input.paymentMethod === 'pix') {
    const trimmedRecipient = input.pixMerchantName?.trim() ?? '';
    if (trimmedRecipient) lines.push(`Recebedor: ${trimmedRecipient}`);
    const trimmedPixKey = input.pixKey?.trim() ?? '';
    if (trimmedPixKey) {
      const keyType = detectPixKeyType(trimmedPixKey);
      lines.push('', keyType ? `Segue chave pix a seguir, ${keyType}` : 'Segue chave pix a seguir.');
    }
  }
  return lines;
}

/** Converte um rascunho de pedido e seus totais no formato de entrada do resumo para WhatsApp. */
export function buildDraftWhatsappSummaryInput(
  draft: OrderDraft, totals: OrderTotals, pixKey?: string, pixMerchantName?: string,
): WhatsappSummaryInput {
  const paidRaw = (draft.appCustomerPaidText ?? '').trim();
  const parsedPaid = isAppOrderChannel(draft.channel) && paidRaw ? parseReaisToCents(paidRaw) : null;
  return {
    customerName: draft.customerName, channel: draft.channel, fulfillmentType: draft.fulfillmentType,
    address: draft.address, items: draft.items, subtotalCents: totals.subtotalCents,
    deliveryFeeCents: totals.deliveryFeeCents, discountCents: totals.discountCents,
    ...(parsedPaid !== null ? { appCustomerPaidCents: parsedPaid } : {}),
    totalCents: totals.totalCents, paymentMethod: draft.paymentMethod,
    changeForCents: draft.paymentMethod === 'dinheiro' ? parseReaisToCents(draft.changeForText) : null,
    changeDueCents: totals.changeDueCents, notes: draft.notes, pixKey, pixMerchantName,
  };
}

/** Monta o texto pronto para WhatsApp separando endereço dos itens; em apps mostra apenas o valor pago pelo cliente se informado. */
export function buildWhatsappOrderSummary(input: WhatsappSummaryInput): string {
  const isApp = isAppOrderChannel(input.channel) || isAppOrderChannel(input.paymentMethod);
  const header = input.orderNumber?.trim() ? `Resumo do pedido #${input.orderNumber.trim()}` : 'Resumo do pedido';
  const summaryLines: string[] = ['Obrigado pelo seu pedido na Esfiha do Rubão!', 'Por favor, confira os dados do seu pedido abaixo:', '', header];
  if (input.customerName?.trim()) summaryLines.push(`Cliente: ${input.customerName.trim()}`);
  if (input.fulfillmentType === 'retirada') summaryLines.push('Modalidade: Retirada no balcão');
  else summaryLines.push(formatAddressLine(input.address) ? `Entrega: ${formatAddressLine(input.address)}` : 'Modalidade: Delivery');
  summaryLines.push('', 'Itens do pedido:');
  for (const item of input.items) summaryLines.push(...formatSummaryItem(item, isApp));
  const totalsLines: string[] = [];
  if (!isApp) {
    if (input.fulfillmentType !== 'retirada' && input.deliveryFeeCents > 0) totalsLines.push(`Taxa de entrega: ${formatCents(input.deliveryFeeCents)}`);
    const disc = input.discountCents ?? 0;
    if (disc > 0) totalsLines.push(`Desconto: -${formatCents(disc)}`);
    if (disc < 0) totalsLines.push(`Acréscimo: +${formatCents(Math.abs(disc))}`);
  }
  if (input.notes?.trim()) totalsLines.push(`Obs. geral: ${input.notes.trim()}`);
  const displayTotal = isApp ? input.appCustomerPaidCents : input.totalCents;
  if (typeof displayTotal === 'number') totalsLines.push(`Valor total: ${formatCents(displayTotal)}`);
  if (totalsLines.length > 0) summaryLines.push('', ...totalsLines);
  summaryLines.push('', ...formatPaymentLines(input, isApp));
  return summaryLines.join('\n');
}
