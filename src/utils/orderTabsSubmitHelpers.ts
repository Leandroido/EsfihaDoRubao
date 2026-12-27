import type { DeliveryZone } from '@/src/types/catalog';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { OrderDraft, OrderInput } from '@/src/types/order';
import { formatCentsToInput, parseReaisToCents } from './currency';
import { validateOrderInput } from './validation';
import { findZoneByNeighborhood } from './zoneLookup';

interface BuildOrderPayloadParams {
  draft: OrderDraft;
  deliveryFeeCents: number;
  changeForCents: number | null;
  customerNameOverride?: string;
}

/** Calcula a taxa de entrega efetiva do rascunho considerando retirada, bairro selecionado ou valor manual. */
export function resolveDraftDeliveryFeeCents(draft: OrderDraft, zones: DeliveryZone[]): number {
  if (draft.fulfillmentType === 'retirada') return 0;
  if (draft.selectedZoneId && draft.selectedZoneId !== 'custom') {
    return zones.find((z) => z.id === draft.selectedZoneId)?.feeCents ?? 0;
  }
  return parseReaisToCents(draft.customFeeText) ?? 0;
}

/** Monta sobrescritas parciais de rascunho a partir de cliente encontrado por telefone e bairros ativos. */
export function buildCustomerDraftOverrides(
  customerName: string,
  customerPhone: string,
  matched: CustomerLookupResult,
  zones: DeliveryZone[],
): Partial<OrderDraft> {
  const matchedZone = findZoneByNeighborhood(zones, matched.address.neighborhood);
  return {
    customerName: customerName.trim() || matched.customerName,
    customerPhone: customerPhone.trim() || matched.customerPhone,
    customerDeliveryNotes: matched.deliveryNotes ?? '',
    address: {
      cep: matched.address.cep ?? '',
      city: matched.address.city ?? '',
      state: matched.address.state ?? '',
      street: matched.address.street ?? '',
      number: matched.address.number ?? '',
      neighborhood: matchedZone ? matchedZone.neighborhood : (matched.address.neighborhood ?? ''),
      complement: matched.address.complement ?? '',
    },
    selectedZoneId: matchedZone ? matchedZone.id : matched.deliveryFeeCents > 0 ? 'custom' : '',
    customFeeText: !matchedZone && matched.deliveryFeeCents > 0 ? formatCentsToInput(matched.deliveryFeeCents) : '',
  };
}

/** Prepara e valida o payload final de criação/edição de pedido a partir do rascunho atual. */
export function buildValidatedOrderPayload({
  draft,
  deliveryFeeCents,
  changeForCents,
  customerNameOverride,
}: BuildOrderPayloadParams): { payload: OrderInput | null; error: string | null } {
  const rawDiscountCents = draft.discountText.trim() ? parseReaisToCents(draft.discountText) : 0;
  if (rawDiscountCents === null) return { payload: null, error: 'Informe um desconto válido.' };

  const channel = draft.channel ?? 'loja';
  const isAppChannel = channel === '99' || channel === 'ifood';
  const rawProfitText = (draft.appNetProfitText ?? '').trim();
  const parsedAppProfit = isAppChannel && rawProfitText ? parseReaisToCents(rawProfitText) : undefined;
  if (parsedAppProfit === null) {
    return { payload: null, error: 'Informe um valor válido para o lucro presumido do app.' };
  }

  const effectiveCustomerName = customerNameOverride?.trim() || draft.customerName;
  const payload: OrderInput = {
    channel,
    fulfillmentType: draft.fulfillmentType,
    items: draft.items,
    customerName: effectiveCustomerName,
    customerPhone: draft.customerPhone,
    address: draft.address,
    deliveryFeeCents,
    discountCents: rawDiscountCents,
    ...(parsedAppProfit !== undefined ? { appNetProfitCents: parsedAppProfit } : {}),
    paymentMethod: draft.paymentMethod,
    changeForCents,
    notes: draft.notes,
  };

  const validationError = validateOrderInput(payload);
  return validationError ? { payload: null, error: validationError } : { payload, error: null };
}
