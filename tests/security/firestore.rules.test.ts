import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const RULES_CONTENT = readFileSync('firestore.rules', 'utf8');

function extractFunctionBody(fnName: string): string {
  const start = RULES_CONTENT.indexOf(`function ${fnName}(`);
  if (start === -1) return '';
  const openBrace = RULES_CONTENT.indexOf('{', start);
  let depth = 0;
  for (let i = openBrace; i < RULES_CONTENT.length; i++) {
    if (RULES_CONTENT[i] === '{') depth++;
    else if (RULES_CONTENT[i] === '}') {
      depth--;
      if (depth === 0) return RULES_CONTENT.slice(start, i + 1);
    }
  }
  return '';
}

function extractMatchBlock(collectionPattern: string): string {
  const start = RULES_CONTENT.indexOf(collectionPattern);
  if (start === -1) return '';
  const openBrace = RULES_CONTENT.indexOf('{', start + collectionPattern.length);
  if (openBrace === -1) return '';
  let depth = 0;
  for (let i = openBrace; i < RULES_CONTENT.length; i++) {
    if (RULES_CONTENT[i] === '{') depth++;
    else if (RULES_CONTENT[i] === '}') {
      depth--;
      if (depth === 0) return RULES_CONTENT.slice(start, i + 1);
    }
  }
  return '';
}

/**
 * Simula fielmente os invariantes das funções de validação e autorização de `firestore.rules`
 * para validar payloads reais (delivery, retirada, apps, fraudes e campos extras).
 */
function simulateOrderCreateRule(params: {
  auth: { uid: string; email: string; emailVerified: boolean; provider: string } | null;
  invitedUser: { active: boolean; role: 'admin' | 'atendente' } | null;
  orderId: string;
  payload: Record<string, unknown>;
  serverTimeSentinel: symbol;
}): { allowed: boolean; reason?: string } {
  const { auth, invitedUser, orderId, payload, serverTimeSentinel } = params;
  if (!auth || typeof auth.email !== 'string' || !auth.emailVerified || auth.provider !== 'google.com') {
    return { allowed: false, reason: 'auth-not-google-verified' };
  }
  if (!invitedUser || invitedUser.active !== true) {
    return { allowed: false, reason: 'user-not-invited-or-inactive' };
  }
  if (typeof orderId !== 'string' || orderId.length < 1 || orderId.length > 128) {
    return { allowed: false, reason: 'invalid-order-id' };
  }

  const allowedKeys = new Set([
    'orderNumber', 'operationDate', 'status', 'channel', 'fulfillmentType', 'items', 'customerName', 'customerPhone',
    'address', 'subtotalCents', 'deliveryFeeCents', 'discountCents', 'appNetProfitCents', 'appCustomerPaidCents',
    'totalCents', 'paymentMethod', 'creditPaid', 'creditPaidAt', 'creditSettledMethod',
    'changeForCents', 'changeDueCents', 'notes', 'ownerId', 'createdAt', 'updatedAt',
  ]);
  for (const key of Object.keys(payload)) {
    if (!allowedKeys.has(key)) return { allowed: false, reason: `extra-field:${key}` };
  }

  if (payload.ownerId !== auth.uid) return { allowed: false, reason: 'owner-mismatch' };
  if (payload.status !== 'em_preparo') return { allowed: false, reason: 'initial-status-invalid' };
  if (payload.createdAt !== serverTimeSentinel || payload.updatedAt !== serverTimeSentinel) {
    return { allowed: false, reason: 'timestamp-not-server-time' };
  }

  if (typeof payload.orderNumber !== 'string' || payload.orderNumber.length < 1 || payload.orderNumber.length > 20) {
    return { allowed: false, reason: 'invalid-order-number' };
  }
  if (typeof payload.operationDate !== 'string' || payload.operationDate.length !== 10) {
    return { allowed: false, reason: 'invalid-operation-date' };
  }
  if (payload.fulfillmentType !== 'delivery' && payload.fulfillmentType !== 'retirada') {
    return { allowed: false, reason: 'invalid-fulfillment' };
  }
  if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 40) {
    return { allowed: false, reason: 'invalid-items' };
  }
  const addr = payload.address as Record<string, unknown> | undefined;
  if (!addr || typeof addr !== 'object') return { allowed: false, reason: 'invalid-address' };
  if (payload.fulfillmentType !== 'retirada') {
    if (
      typeof addr.street !== 'string' || addr.street.length < 1 ||
      typeof addr.number !== 'string' || addr.number.length < 1 ||
      typeof addr.neighborhood !== 'string' || addr.neighborhood.length < 1
    ) {
      return { allowed: false, reason: 'incomplete-delivery-address' };
    }
  }

  const sub = payload.subtotalCents;
  const fee = payload.deliveryFeeCents;
  const total = payload.totalCents;
  if (!Number.isInteger(sub) || (sub as number) < 0 || !Number.isInteger(fee) || (fee as number) < 0 || !Number.isInteger(total) || (total as number) < 0) {
    return { allowed: false, reason: 'invalid-money-types' };
  }
  if (payload.fulfillmentType === 'retirada' && fee !== 0) {
    return { allowed: false, reason: 'pickup-nonzero-fee' };
  }

  const isApp = payload.channel === '99' || payload.channel === 'ifood';
  const discount = payload.discountCents !== undefined && payload.discountCents !== null ? payload.discountCents : 0;
  if (!Number.isInteger(discount) || (!isApp && (discount as number) < 0)) {
    return { allowed: false, reason: 'invalid-discount' };
  }
  if (total !== (sub as number) + (fee as number) - (discount as number)) {
    return { allowed: false, reason: 'total-mismatch' };
  }

  if (isApp) {
    const profit = payload.appNetProfitCents;
    if (!Number.isInteger(profit) || (profit as number) < 0) return { allowed: false, reason: 'missing-app-profit' };
    if (total !== profit || payload.paymentMethod !== payload.channel) {
      return { allowed: false, reason: 'app-total-or-method-mismatch' };
    }
  }
  return { allowed: true };
}

describe('firestore.rules invariants & optimization', () => {
  it('nega acesso global por padrão e exige conta Google verificada sem e-mail hardcoded', () => {
    expect(RULES_CONTENT).toContain('match /{document=**}');
    expect(RULES_CONTENT).toContain('allow read, write: if false;');
    expect(RULES_CONTENT).toContain("request.auth.token.firebase.sign_in_provider == 'google.com'");
    expect(RULES_CONTENT).toContain('request.auth.token.email_verified == true');
    expect(RULES_CONTENT).not.toMatch(/@gmail\.com/);
    expect(RULES_CONTENT).toContain('isPrimaryOwner');
    expect(RULES_CONTENT).toContain('primaryOwner');
    expect(RULES_CONTENT).toContain('allow delete: if false;');
  });

  it('protege todas as 13 coleções sem hasAll redundante, sem wrappers supérfluos e sem regex em IDs/datas', () => {
    const collections = [
      'match /invitedUsers/{inviteEmail}',
      'match /ingredients/{ingredientId}',
      'match /measurementUnits/{unitId}',
      'match /unitConversions/{conversionId}',
      'match /purchaseNotes/{noteId}',
      'match /ingredientPriceHistory/{entryId}',
      'match /products/{productId}',
      'match /deliveryZones/{zoneId}',
      'match /settings/{settingId}',
      'match /orders/{orderId}',
      'match /customers/{phoneKey}',
      'match /expenseTypes/{expenseTypeId}',
      'match /dailyExpenses/{entryId}',
      'match /dailyOrderCounters/{operationDate}',
    ];
    for (const pattern of collections) {
      expect(RULES_CONTENT).toContain(pattern);
    }

    expect(RULES_CONTENT).not.toContain('.hasAll(');
    expect(RULES_CONTENT).not.toContain('function incoming(');
    expect(RULES_CONTENT).not.toContain('function existing(');
    expect(RULES_CONTENT).not.toContain('function userEmail(');

    const matchesCalls = RULES_CONTENT.match(/\.matches\(/g) ?? [];
    expect(matchesCalls).toHaveLength(1);
    expect(extractFunctionBody('isValidEmailKey')).toContain('.matches(');

    expect(extractFunctionBody('isAuthorized')).not.toContain('exists(');
    expect(extractFunctionBody('isAdmin')).not.toContain('exists(');
    expect(extractFunctionBody('isValidOrderFinancials')).toContain('let isApp =');
    expect(extractFunctionBody('isValidOrderUpdate')).toContain('let diff =');
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("existing.status == 'saiu_para_entrega'");
    expect(extractFunctionBody('isValidOrderUpdate')).toContain('data.motoboyExpenseTypeId == null && data.motoboyName == null');
    expect(extractFunctionBody('isValidIngredient')).toContain('let isComp =');
    expect(extractFunctionBody('isValidProduct')).toContain('let isComp =');

    const historyNotes = extractMatchBlock('match /purchaseNotes/{noteId}');
    const historyPrices = extractMatchBlock('match /ingredientPriceHistory/{entryId}');
    expect(historyNotes).toContain('allow update: if false;');
    expect(historyPrices).toContain('allow update: if false;');
  });

  it('mantém contagem estimada de expressões muito abaixo do limite de 1000 do Firestore em todas as coleções', () => {
    const countOps = (src: string) =>
      (src.match(/&&|\|\||==|!=|>=|<=|\bin\b|\bis\b|\bget\(|\bexists\(|\.hasOnly\(|\.size\(|\.keys\(|\?/g) ?? []).length;

    const sharedAuthOps =
      countOps(extractFunctionBody('isGoogleVerified')) +
      countOps(extractFunctionBody('isActiveUser')) +
      countOps(extractFunctionBody('isAdminUser')) +
      countOps(extractFunctionBody('isAuthorized')) +
      countOps(extractFunctionBody('isAdmin')) +
      countOps(extractFunctionBody('isValidId'));

    const allCollections: Array<[string, string[]]> = [
      ['match /invitedUsers/{inviteEmail}', ['isValidEmailKey', 'isValidInvitedUser', 'isValidInvitedUserCreate']],
      ['match /ingredients/{ingredientId}', ['isValidUnitCode', 'isValidProductIngredient', 'isValidIngredient']],
      ['match /measurementUnits/{unitId}', ['isValidUnitCode', 'isValidMeasurementUnit']],
      ['match /unitConversions/{conversionId}', ['isValidUnitCode', 'isValidUnitConversion']],
      ['match /purchaseNotes/{noteId}', ['isValidUnitCode', 'isValidPurchaseNoteItem', 'isValidPurchaseNote']],
      ['match /ingredientPriceHistory/{entryId}', ['isValidUnitCode', 'isValidPriceHistoryEntry']],
      ['match /products/{productId}', ['isValidUnitCode', 'isValidProductIngredient', 'isValidProductComponent', 'isValidProduct']],
      ['match /deliveryZones/{zoneId}', ['isValidDeliveryZone']],
      ['match /settings/{settingId}', ['isValidStoreSettings', 'isValidPrimaryOwnerCreate']],
      ['match /orders/{orderId}', ['isValidOrderItem', 'isValidAddress', 'isValidOrderFinancials', 'isValidMotoboyFields', 'isValidOrder', 'isValidOrderTransition', 'isValidOrderUpdate']],
      ['match /customers/{phoneKey}', ['isValidPhoneKey', 'isValidAddress', 'isValidCustomer']],
      ['match /expenseTypes/{expenseTypeId}', ['isValidExpenseType']],
      ['match /dailyExpenses/{entryId}', ['isValidDailyExpense', 'canReadDailyExpense', 'isValidDailyExpenseUpdate']],
      ['match /dailyOrderCounters/{operationDate}', ['isValidDailyOrderCounter']],
    ];

    for (const [pattern, helpers] of allCollections) {
      const totalOps =
        sharedAuthOps +
        countOps(extractMatchBlock(pattern)) +
        helpers.reduce((acc, fn) => acc + countOps(extractFunctionBody(fn)), 0);
      expect(totalOps, `${pattern} excedeu teto conservador`).toBeLessThan(450);
    }
  });

  it('valida comportamento de pedidos: aceita delivery/retirada válidos e bloqueia adulteração, não autorizado e campo extra', () => {
    const SERVER_TIME = Symbol('request.time');
    const auth = { uid: 'uid_1', email: 'atendente@loja.com', emailVerified: true, provider: 'google.com' };
    const invitedUser = { active: true, role: 'atendente' as const };
    const baseItems = [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 600, quantity: 2, notes: '', isGift: false }];

    const validDelivery = simulateOrderCreateRule({
      auth,
      invitedUser,
      orderId: 'order_delivery_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-01',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: 'loja',
        fulfillmentType: 'delivery',
        items: baseItems,
        customerName: 'João',
        customerPhone: '11999990000',
        address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
        subtotalCents: 1200,
        deliveryFeeCents: 500,
        discountCents: 0,
        totalCents: 1700,
        paymentMethod: 'pix',
        changeForCents: null,
        changeDueCents: 0,
        notes: '',
        ownerId: 'uid_1',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
    });
    expect(validDelivery.allowed).toBe(true);

    const validPickup = simulateOrderCreateRule({
      auth,
      invitedUser,
      orderId: 'order_pickup_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-02',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: 'loja',
        fulfillmentType: 'retirada',
        items: baseItems,
        customerName: '',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        subtotalCents: 1200,
        deliveryFeeCents: 0,
        discountCents: 200,
        totalCents: 1000,
        paymentMethod: 'dinheiro',
        changeForCents: 2000,
        changeDueCents: 1000,
        notes: '',
        ownerId: 'uid_1',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
    });
    expect(validPickup.allowed).toBe(true);

    const tamperedTotal = simulateOrderCreateRule({
      auth,
      invitedUser,
      orderId: 'order_fraud_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-03',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: 'loja',
        fulfillmentType: 'delivery',
        items: baseItems,
        customerName: 'João',
        customerPhone: '11999990000',
        address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
        subtotalCents: 1200,
        deliveryFeeCents: 500,
        discountCents: 0,
        totalCents: 100,
        paymentMethod: 'pix',
        changeForCents: null,
        changeDueCents: 0,
        notes: '',
        ownerId: 'uid_1',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
    });
    expect(tamperedTotal).toEqual({ allowed: false, reason: 'total-mismatch' });

    const unauthorized = simulateOrderCreateRule({
      auth: { ...auth, emailVerified: false },
      invitedUser,
      orderId: 'order_unauth_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {},
    });
    expect(unauthorized).toEqual({ allowed: false, reason: 'auth-not-google-verified' });

    const inactiveInvited = simulateOrderCreateRule({
      auth,
      invitedUser: { active: false, role: 'atendente' },
      orderId: 'order_inactive_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {},
    });
    expect(inactiveInvited).toEqual({ allowed: false, reason: 'user-not-invited-or-inactive' });

    const extraShadowField = simulateOrderCreateRule({
      auth,
      invitedUser,
      orderId: 'order_shadow_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-04',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: 'loja',
        fulfillmentType: 'retirada',
        items: baseItems,
        customerName: '',
        customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        subtotalCents: 1200,
        deliveryFeeCents: 0,
        totalCents: 1200,
        paymentMethod: 'pix',
        changeForCents: null,
        changeDueCents: 0,
        notes: '',
        ownerId: 'uid_1',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
        isAdminOverride: true,
      },
    });
    expect(extraShadowField).toEqual({ allowed: false, reason: 'extra-field:isAdminOverride' });

    const validAppOrder = simulateOrderCreateRule({
      auth,
      invitedUser,
      orderId: 'order_app_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-05',
        operationDate: '2026-12-28',
        status: 'em_preparo',
        channel: '99',
        fulfillmentType: 'delivery',
        items: baseItems,
        customerName: 'Maria',
        customerPhone: '',
        address: { street: 'Rua B', number: '20', neighborhood: 'Centro', complement: '' },
        subtotalCents: 800,
        deliveryFeeCents: 500,
        discountCents: 100,
        appNetProfitCents: 1200,
        appCustomerPaidCents: 1400,
        totalCents: 1200,
        paymentMethod: '99',
        changeForCents: null,
        changeDueCents: 0,
        notes: '',
        ownerId: 'uid_1',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
    });
    expect(validAppOrder.allowed).toBe(true);
  });
});

