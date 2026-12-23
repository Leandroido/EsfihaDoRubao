import type { FulfillmentType, OrderAddress, OrderDraft, OrderItem, PaymentMethod } from '@/src/types/order';
import { formatCents, parseReaisToCents } from './currency';
import { formatAddressLine, PAYMENT_METHOD_LABELS } from './orderFormat';
import { calculateItemSubtotalCents, type OrderTotals } from './orderMath';

/** Dados necessários para montar o texto de resumo do pedido para WhatsApp. */
export interface WhatsappSummaryInput {
  orderNumber?: string;
  customerName?: string;
  fulfillmentType: FulfillmentType;
  address: OrderAddress;
  items: readonly OrderItem[];
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  changeDueCents: number;
  notes?: string;
  pixKey?: string;
  pixMerchantName?: string;
}

function formatSummaryItem(item: OrderItem): string[] {
  const itemTotal = calculateItemSubtotalCents(item);
  const priceLabel = item.isGift || itemTotal === 0 ? `Brinde (${formatCents(0)})` : formatCents(itemTotal);
  const lines = [`- ${item.quantity}x ${item.productName} — ${priceLabel}`];
  if (item.notes.trim()) lines.push(`  Obs: ${item.notes.trim()}`);
  return lines;
}

function isValidCpfDigits(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const calcDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };
  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);
}

/** Identifica automaticamente o tipo da chave Pix salva no banco. */
export function detectPixKeyType(pixKey: string): string | null {
  const raw = pixKey.trim();
  if (!raw) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return 'E-mail';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw)) return 'Chave aleatória';
  if (!/^[0-9.\-/\s()+]+$/.test(raw)) return null;

  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && digits.length >= 12 && digits.length <= 15) return 'Telefone';
  if (digits.length === 14) return 'CNPJ';
  if (digits.length === 10) return 'Telefone';
  if (digits.length === 11) {
    if (/[()]/.test(raw)) return 'Telefone';
    if (/[.-]/.test(raw)) return 'CPF';
    if (isValidCpfDigits(digits)) return 'CPF';
    if (/^[1-9]{2}9\d{8}$/.test(digits)) return 'Telefone';
    return 'CPF';
  }
  return null;
}

function formatPaymentLines(input: WhatsappSummaryInput): string[] {
  const methodLabel = PAYMENT_METHOD_LABELS[input.paymentMethod];
  if (input.paymentMethod === 'dinheiro' && input.changeForCents !== null) {
    return [`Forma de pagamento: ${methodLabel} (troco para ${formatCents(input.changeForCents)} · levar ${formatCents(input.changeDueCents)})`];
  }
  const lines = [`Forma de pagamento: ${methodLabel}`];
  if (input.paymentMethod === 'pix') {
    const trimmedRecipient = input.pixMerchantName?.trim() ?? '';
    if (trimmedRecipient) {
      lines.push(`Recebedor: ${trimmedRecipient}`);
    }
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
  draft: OrderDraft,
  totals: OrderTotals,
  pixKey?: string,
  pixMerchantName?: string,
): WhatsappSummaryInput {
  return {
    customerName: draft.customerName,
    fulfillmentType: draft.fulfillmentType,
    address: draft.address,
    items: draft.items,
    subtotalCents: totals.subtotalCents,
    deliveryFeeCents: totals.deliveryFeeCents,
    discountCents: totals.discountCents,
    totalCents: totals.totalCents,
    paymentMethod: draft.paymentMethod,
    changeForCents: draft.paymentMethod === 'dinheiro' ? parseReaisToCents(draft.changeForText) : null,
    changeDueCents: totals.changeDueCents,
    notes: draft.notes,
    pixKey,
    pixMerchantName,
  };
}

/**
 * Monta o texto pronto para WhatsApp com agradecimento, pedido de conferência,
 * resumo dos itens, entrega/retirada, pagamento e valor total.
 */
export function buildWhatsappOrderSummary(input: WhatsappSummaryInput): string {
  const header = input.orderNumber?.trim() ? `Resumo do pedido #${input.orderNumber.trim()}` : 'Resumo do pedido';
  const summaryLines: string[] = [
    'Obrigado pelo seu pedido na Esfiha do Rubão!',
    'Por favor, confira os dados do seu pedido abaixo:',
    '',
    header,
  ];
  if (input.customerName?.trim()) summaryLines.push(`Cliente: ${input.customerName.trim()}`);
  if (input.fulfillmentType === 'retirada') {
    summaryLines.push('Modalidade: Retirada no balcão');
  } else {
    const addressLine = formatAddressLine(input.address);
    summaryLines.push(addressLine ? `Entrega: ${addressLine}` : 'Modalidade: Delivery');
  }
  for (const item of input.items) summaryLines.push(...formatSummaryItem(item));
  if (input.fulfillmentType !== 'retirada' && input.deliveryFeeCents > 0) {
    summaryLines.push(`Taxa de entrega: ${formatCents(input.deliveryFeeCents)}`);
  }
  if ((input.discountCents ?? 0) > 0) summaryLines.push(`Desconto: -${formatCents(input.discountCents ?? 0)}`);
  if (input.notes?.trim()) summaryLines.push(`Obs. geral: ${input.notes.trim()}`);
  summaryLines.push(`Valor total: ${formatCents(input.totalCents)}`, '', ...formatPaymentLines(input));
  return summaryLines.join('\n');
}
