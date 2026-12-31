const VALID_STATUS = new Set(['em_preparo', 'saiu_para_entrega', 'concluido', 'cancelado']);
const VALID_CHANNEL = new Set(['loja', '99', 'ifood']);
const VALID_FULFILLMENT = new Set(['delivery', 'retirada']);
const VALID_ID_RX = /^[a-zA-Z0-9_-]{1,128}$/;
const OP_DATE_RX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

const strLen = (v: unknown) => (typeof v === 'string' ? v.length : -1);
const numKind = (v: unknown) =>
  v === undefined ? 'undef' : v === null ? 'null' : typeof v !== 'number' ? typeof v : Number.isInteger(v) ? 'int' : 'float';

function checkLocalRuleFlags(payload: Record<string, unknown>, authUid?: string | null) {
  const items = Array.isArray(payload.items) ? (payload.items as Array<Record<string, unknown>>) : [];
  const item = items[0] ?? {};
  const addr = (payload.address && typeof payload.address === 'object' ? payload.address : {}) as Record<string, unknown>;
  const isApp = payload.channel === '99' || payload.channel === 'ifood';
  const sub = typeof payload.subtotalCents === 'number' ? payload.subtotalCents : -1;
  const fee = typeof payload.deliveryFeeCents === 'number' ? payload.deliveryFeeCents : -1;
  const disc = typeof payload.discountCents === 'number' ? payload.discountCents : 0;
  const tot = typeof payload.totalCents === 'number' ? payload.totalCents : -1;
  return {
    opDateOk: typeof payload.operationDate === 'string' && OP_DATE_RX.test(payload.operationDate),
    statusOk: typeof payload.status === 'string' && VALID_STATUS.has(payload.status),
    channelOk: payload.channel === undefined || payload.channel === null || (typeof payload.channel === 'string' && VALID_CHANNEL.has(payload.channel)),
    fulfillmentOk: typeof payload.fulfillmentType === 'string' && VALID_FULFILLMENT.has(payload.fulfillmentType),
    itemOk: items.length >= 1 && items.length <= 40 && typeof item.productId === 'string' && item.productId.length <= 128 &&
      typeof item.productName === 'string' && item.productName.length >= 1 && item.productName.length <= 80 &&
      Number.isInteger(item.quantity) && (item.quantity as number) > 0 && Number.isInteger(item.unitPriceCents) && (item.unitPriceCents as number) >= 0,
    addrOk: typeof addr.street === 'string' && addr.street.length <= 120 &&
      (addr.cep === undefined || (typeof addr.cep === 'string' && addr.cep.length <= 9)) &&
      (addr.city === undefined || (typeof addr.city === 'string' && addr.city.length <= 80)) &&
      (addr.state === undefined || (typeof addr.state === 'string' && addr.state.length <= 2)) &&
      (addr.complement === undefined || (typeof addr.complement === 'string' && addr.complement.length <= 120)),
    totalsOk: Number.isInteger(sub) && Number.isInteger(fee) && Number.isInteger(tot) &&
      (payload.discountCents == null ? tot === sub + fee : Number.isInteger(disc) && tot === sub + fee - disc),
    appOk: !isApp || (Number.isInteger(payload.appNetProfitCents) && Number.isInteger(fee) &&
      tot === payload.appNetProfitCents &&
      (payload.paymentMethod === payload.channel || payload.paymentMethod === 'dinheiro') &&
      (payload.paymentMethod === 'dinheiro'
        ? (Number.isInteger(payload.appCustomerPaidCents) && (payload.appCustomerPaidCents as number) > 0)
        : (payload.changeForCents === null && (payload.appCustomerPaidCents == null || (Number.isInteger(payload.appCustomerPaidCents) && (payload.appCustomerPaidCents as number) >= 0))))),
    ownerOk: typeof payload.ownerId === 'string' && VALID_ID_RX.test(payload.ownerId) && (!authUid || payload.ownerId === authUid),
  };
}

/**
 * Gera um resumo técnico sem dados pessoais (PII) do payload de pedido para diagnosticar recusas do Firestore.
 */
export function buildOrderErrorContext(
  payload: Record<string, unknown>,
  authUid?: string | null,
): Record<string, unknown> {
  const items = Array.isArray(payload.items) ? (payload.items as Array<Record<string, unknown>>) : [];
  const firstItem = items[0] ?? {};
  const address = (payload.address && typeof payload.address === 'object' ? payload.address : {}) as Record<string, unknown>;
  const ruleChecks = checkLocalRuleFlags(payload, authUid);

  return {
    keys: Object.keys(payload).sort(),
    channel: payload.channel ?? null,
    fulfillmentType: payload.fulfillmentType ?? null,
    paymentMethod: payload.paymentMethod ?? null,
    status: payload.status ?? null,
    operationDate: payload.operationDate ?? null,
    orderNumber: payload.orderNumber ?? null,
    subtotalCents: payload.subtotalCents ?? null,
    deliveryFeeCents: payload.deliveryFeeCents ?? null,
    discountCents: payload.discountCents ?? null,
    appNetProfitCents: payload.appNetProfitCents ?? null,
    appCustomerPaidCents: payload.appCustomerPaidCents ?? null,
    totalCents: payload.totalCents ?? null,
    changeForCents: payload.changeForCents ?? null,
    changeDueCents: payload.changeDueCents ?? null,
    numKinds: {
      sub: numKind(payload.subtotalCents), fee: numKind(payload.deliveryFeeCents),
      disc: numKind(payload.discountCents), appProfit: numKind(payload.appNetProfitCents),
      appPaid: numKind(payload.appCustomerPaidCents), total: numKind(payload.totalCents),
      changeDue: numKind(payload.changeDueCents),
    },
    itemsCount: items.length,
    firstItemKeys: Object.keys(firstItem).sort(),
    firstItemDetail: {
      productIdLen: strLen(firstItem.productId), productNameLen: strLen(firstItem.productName),
      notesLen: strLen(firstItem.notes), isGiftType: typeof firstItem.isGift,
      qtyKind: numKind(firstItem.quantity), priceKind: numKind(firstItem.unitPriceCents),
    },
    addressKeys: Object.keys(address).sort(),
    addressDetail: {
      streetLen: strLen(address.street), numberLen: strLen(address.number),
      neighborhoodLen: strLen(address.neighborhood), complementLen: strLen(address.complement),
      cepLen: strLen(address.cep), cityLen: strLen(address.city), stateLen: strLen(address.state),
    },
    customerNameLen: strLen(payload.customerName),
    customerPhoneLen: strLen(payload.customerPhone),
    notesLen: strLen(payload.notes),
    hasOwnerId: typeof payload.ownerId === 'string' && payload.ownerId.length > 0,
    ownerMatchesAuth: typeof payload.ownerId === 'string' && Boolean(authUid) && payload.ownerId === authUid,
    ruleChecks,
  };
}
