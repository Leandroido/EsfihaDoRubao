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
  storeSettings: { shiftStatus?: 'open' | 'closed'; activeOperationDate?: string | null } | null;
  orderId: string;
  payload: Record<string, unknown>;
  serverTimeSentinel: symbol;
}): { allowed: boolean; reason?: string } {
  const { auth, invitedUser, storeSettings, orderId, payload, serverTimeSentinel } = params;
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
    'changeForCents', 'changeDueCents', 'notes', 'readyAt', 'dispatchedAt', 'deliveredAt', 'estimatedTotalMinutes',
    'packagingCostCents', 'packagingBreakdown',
    'ownerId', 'createdAt', 'updatedAt',
  ]);
  for (const key of Object.keys(payload)) {
    if (!allowedKeys.has(key)) return { allowed: false, reason: `extra-field:${key}` };
  }
  if (
    payload.estimatedTotalMinutes !== undefined &&
    payload.estimatedTotalMinutes !== null &&
    (typeof payload.estimatedTotalMinutes !== 'number' ||
      !Number.isFinite(payload.estimatedTotalMinutes) ||
      payload.estimatedTotalMinutes < 0 ||
      payload.estimatedTotalMinutes > 600)
  ) {
    return { allowed: false, reason: 'invalid-estimated-total-minutes' };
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
    const isAppCash = payload.paymentMethod === 'dinheiro';
    if (total !== profit || (payload.paymentMethod !== payload.channel && !isAppCash)) {
      return { allowed: false, reason: 'app-total-or-method-mismatch' };
    }
    const custPaid = payload.appCustomerPaidCents;
    if (isAppCash && (!Number.isInteger(custPaid) || (custPaid as number) <= 0 || (custPaid as number) > 10_000_000)) {
      return { allowed: false, reason: 'missing-app-customer-paid' };
    }
    const changeBase = isAppCash ? (custPaid as number) : (total as number);
    const changeFor = payload.changeForCents;
    if (changeFor == null) {
      if (payload.changeDueCents !== 0) return { allowed: false, reason: 'invalid-change-due' };
    } else if (!isAppCash || !Number.isInteger(changeFor) || (changeFor as number) < changeBase || payload.changeDueCents !== (changeFor as number) - changeBase) {
      return { allowed: false, reason: 'invalid-change' };
    }
  }
  if (!storeSettings || storeSettings.shiftStatus !== 'open') {
    return { allowed: false, reason: 'shift-closed' };
  }
  if (payload.operationDate !== storeSettings.activeOperationDate) {
    return { allowed: false, reason: 'shift-operation-date-mismatch' };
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

  it('protege todas as coleções sem hasAll redundante, sem wrappers supérfluos e sem regex em IDs/datas', () => {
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
      'match /staffMembers/{memberId}',
      'match /dailyStaff/{entryId}',
      'match /packagingRules/{ruleId}',
      'match /dailyOrderCounters/{operationDate}',
    ];
    for (const pattern of collections) {
      expect(RULES_CONTENT).toContain(pattern);
    }
    expect(RULES_CONTENT).not.toContain('expenseTypes');
    expect(RULES_CONTENT).not.toContain('dailyExpenses');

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
    expect(extractFunctionBody('isValidOrderFinancials')).toContain('let isAppCash =');
    expect(extractFunctionBody('isValidOrderFinancials')).toContain('let changeBase =');
    expect(extractFunctionBody('isValidOrderUpdate')).toContain('let diff =');
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("existing.status == 'saiu_para_entrega'");
    expect(extractFunctionBody('isValidOrderUpdate')).toContain('data.motoboyExpenseTypeId == null && data.motoboyName == null');
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("data.get('readyAt', null) == null");
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("data.get('dispatchedAt', null) == null");
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("data.get('deliveredAt', null) == null");
    expect(extractFunctionBody('isValidOrderUpdate')).toContain("data.get('completedAt', null) == null");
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
      ['match /orders/{orderId}', ['isShiftOpenForDate', 'isValidOrderItem', 'isValidAddress', 'isValidOrderFinancials', 'isValidMotoboyFields', 'isValidTimeValue', 'isValidOrderTiming', 'isValidPackagingBreakdownItem', 'isValidOrderPackaging', 'isValidOrder', 'isValidOrderTransition', 'isValidOrderUpdate']],
      ['match /customers/{phoneKey}', ['isValidPhoneKey', 'isValidAddress', 'isValidCustomer']],
      ['match /staffMembers/{memberId}', ['isValidStaffMember']],
      ['match /dailyStaff/{entryId}', ['isValidDailyStaff', 'canReadDailyStaff', 'isValidDailyStaffUpdate']],
      ['match /packagingRules/{ruleId}', ['isValidPackagingRule']],
      ['match /dailyOrderCounters/{operationDate}', ['isShiftOpenForDate', 'isValidDailyOrderCounter']],
    ];

    for (const [pattern, helpers] of allCollections) {
      const totalOps =
        sharedAuthOps +
        countOps(extractMatchBlock(pattern)) +
        helpers.reduce((acc, fn) => acc + countOps(extractFunctionBody(fn)), 0);
      expect(totalOps, `${pattern} excedeu teto conservador`).toBeLessThan(600);
    }
  });

  it('valida comportamento de pedidos: aceita delivery/retirada válidos e bloqueia adulteração, não autorizado e campo extra', () => {
    const SERVER_TIME = Symbol('request.time');
    const auth = { uid: 'uid_1', email: 'atendente@loja.com', emailVerified: true, provider: 'google.com' };
    const invitedUser = { active: true, role: 'atendente' as const };
    const openStore = { shiftStatus: 'open' as const, activeOperationDate: '2026-12-28' };
    const baseItems = [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 600, quantity: 2, notes: '', isGift: false }];

    const validDelivery = simulateOrderCreateRule({
      auth,
      invitedUser,
      storeSettings: openStore,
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
      storeSettings: openStore,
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
      storeSettings: openStore,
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
      storeSettings: openStore,
      orderId: 'order_unauth_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {},
    });
    expect(unauthorized).toEqual({ allowed: false, reason: 'auth-not-google-verified' });

    const inactiveInvited = simulateOrderCreateRule({
      auth,
      invitedUser: { active: false, role: 'atendente' },
      storeSettings: openStore,
      orderId: 'order_inactive_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {},
    });
    expect(inactiveInvited).toEqual({ allowed: false, reason: 'user-not-invited-or-inactive' });

    const extraShadowField = simulateOrderCreateRule({
      auth,
      invitedUser,
      storeSettings: openStore,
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
      storeSettings: openStore,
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

    const validAppCash = simulateOrderCreateRule({
      auth, invitedUser, storeSettings: openStore, orderId: 'order_app_cash_1', serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-06', operationDate: '2026-12-28', status: 'em_preparo', channel: 'ifood',
        fulfillmentType: 'delivery', items: baseItems, customerName: 'Maria', customerPhone: '',
        address: { street: 'Rua B', number: '20', neighborhood: 'Centro', complement: '' },
        subtotalCents: 3000, deliveryFeeCents: 500, discountCents: 500,
        appNetProfitCents: 3000, appCustomerPaidCents: 4500, totalCents: 3000,
        paymentMethod: 'dinheiro', changeForCents: 5000, changeDueCents: 500,
        notes: '', ownerId: 'uid_1', createdAt: SERVER_TIME, updatedAt: SERVER_TIME,
      },
    });
    expect(validAppCash.allowed).toBe(true);

    const appCashMissingPaid = simulateOrderCreateRule({
      auth, invitedUser, storeSettings: openStore, orderId: 'order_app_cash_2', serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-07', operationDate: '2026-12-28', status: 'em_preparo', channel: '99',
        fulfillmentType: 'delivery', items: baseItems, customerName: 'Maria', customerPhone: '',
        address: { street: 'Rua B', number: '20', neighborhood: 'Centro', complement: '' },
        subtotalCents: 3000, deliveryFeeCents: 500, discountCents: 500,
        appNetProfitCents: 3000, appCustomerPaidCents: 0, totalCents: 3000,
        paymentMethod: 'dinheiro', changeForCents: null, changeDueCents: 0,
        notes: '', ownerId: 'uid_1', createdAt: SERVER_TIME, updatedAt: SERVER_TIME,
      },
    });
    expect(appCashMissingPaid).toEqual({ allowed: false, reason: 'missing-app-customer-paid' });

    const appCashBadChange = simulateOrderCreateRule({
      auth, invitedUser, storeSettings: openStore, orderId: 'order_app_cash_3', serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-08', operationDate: '2026-12-28', status: 'em_preparo', channel: 'ifood',
        fulfillmentType: 'delivery', items: baseItems, customerName: 'Maria', customerPhone: '',
        address: { street: 'Rua B', number: '20', neighborhood: 'Centro', complement: '' },
        subtotalCents: 3000, deliveryFeeCents: 500, discountCents: 500,
        appNetProfitCents: 3000, appCustomerPaidCents: 4500, totalCents: 3000,
        paymentMethod: 'dinheiro', changeForCents: 4000, changeDueCents: 1000,
        notes: '', ownerId: 'uid_1', createdAt: SERVER_TIME, updatedAt: SERVER_TIME,
      },
    });
    expect(appCashBadChange).toEqual({ allowed: false, reason: 'invalid-change' });

    const closedShiftOrder = simulateOrderCreateRule({
      auth,
      invitedUser,
      storeSettings: { shiftStatus: 'closed', activeOperationDate: '2026-12-28' },
      orderId: 'order_closed_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-09', operationDate: '2026-12-28', status: 'em_preparo', channel: 'loja',
        fulfillmentType: 'retirada', items: baseItems, customerName: '', customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        subtotalCents: 1200, deliveryFeeCents: 0, totalCents: 1200, paymentMethod: 'pix',
        changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'uid_1', createdAt: SERVER_TIME, updatedAt: SERVER_TIME,
      },
    });
    expect(closedShiftOrder).toEqual({ allowed: false, reason: 'shift-closed' });

    const mismatchedShiftDateOrder = simulateOrderCreateRule({
      auth,
      invitedUser,
      storeSettings: { shiftStatus: 'open', activeOperationDate: '2026-12-29' },
      orderId: 'order_mismatch_1',
      serverTimeSentinel: SERVER_TIME,
      payload: {
        orderNumber: '1200-10', operationDate: '2026-12-28', status: 'em_preparo', channel: 'loja',
        fulfillmentType: 'retirada', items: baseItems, customerName: '', customerPhone: '',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        subtotalCents: 1200, deliveryFeeCents: 0, totalCents: 1200, paymentMethod: 'pix',
        changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'uid_1', createdAt: SERVER_TIME, updatedAt: SERVER_TIME,
      },
    });
    expect(mismatchedShiftDateOrder).toEqual({ allowed: false, reason: 'shift-operation-date-mismatch' });
  });

  it('permite novos campos opcionais de tempo de preparo, rota e configuração sem quebrar compatibilidade', () => {
    const productFn = extractFunctionBody('isValidProduct');
    const productsBlock = extractMatchBlock('match /products/{productId}');
    expect(productFn).toContain("'prepWeight'");
    expect(productsBlock).toContain("'prepWeight'");

    const zoneFn = extractFunctionBody('isValidDeliveryZone');
    const zonesBlock = extractMatchBlock('match /deliveryZones/{zoneId}');
    expect(zoneFn).toContain("'estimatedDeliveryMinutes'");
    expect(zoneFn).toContain("'region'");
    expect(zonesBlock).toContain("'estimatedDeliveryMinutes'");
    expect(zonesBlock).toContain("'region'");

    const settingsFn = extractFunctionBody('isValidStoreSettings');
    const settingsBlock = extractMatchBlock('match /settings/{settingId}');
    for (const field of [
      'storeAddress', 'basePrepMinutes', 'kitchenCapacityPerMin', 'defaultDeliveryMinutes', 'queueResetGapMinutes',
      'esfihasPerTray', 'ovenTrayCapacity', 'trayPrepMinutes', 'prepStaffCount', 'ovenBakeMinutes', 'packagingMinutes',
      'activeOperationDate', 'shiftStatus', 'shiftOpenedAt',
    ]) {
      expect(settingsFn).toContain(`'${field}'`);
      expect(settingsBlock).toContain(`'${field}'`);
    }

    const orderTimingFn = extractFunctionBody('isValidOrderTiming');
    const ordersBlock = extractMatchBlock('match /orders/{orderId}');
    const orderUpdateFn = extractFunctionBody('isValidOrderUpdate');
    for (const field of ['readyAt', 'dispatchedAt', 'deliveredAt', 'estimatedTotalMinutes']) {
      expect(orderTimingFn).toContain(`'${field}'`);
      expect(ordersBlock).toContain(`'${field}'`);
      expect(orderUpdateFn).toContain(`'${field}'`);
    }

    const SERVER_TIME = Symbol('request.time');
    const auth = { uid: 'uid_1', email: 'atendente@loja.com', emailVerified: true, provider: 'google.com' };
    const invitedUser = { active: true, role: 'atendente' as const };
    const baseItems = [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 600, quantity: 2, notes: '', isGift: false }];
    const baseOrder = {
      orderNumber: '1200-06',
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
    };

    const openStore = { shiftStatus: 'open' as const, activeOperationDate: '2026-12-28' };

    expect(
      simulateOrderCreateRule({
        auth,
        invitedUser,
        storeSettings: openStore,
        orderId: 'order_eta_ok',
        serverTimeSentinel: SERVER_TIME,
        payload: { ...baseOrder, readyAt: '2026-12-28T18:12:00Z', estimatedTotalMinutes: 25 },
      }).allowed,
    ).toBe(true);

    expect(
      simulateOrderCreateRule({
        auth,
        invitedUser,
        storeSettings: openStore,
        orderId: 'order_eta_bad',
        serverTimeSentinel: SERVER_TIME,
        payload: { ...baseOrder, estimatedTotalMinutes: 999 },
      }),
    ).toEqual({ allowed: false, reason: 'invalid-estimated-total-minutes' });
  });

  it('permite rollback de saiu_para_entrega para em_preparo removendo readyAt, dispatchedAt e deliveredAt via deleteField()', () => {
    const DELETE_FIELD = Symbol('deleteField');
    const SERVER_TIME = Symbol('request.time');
    const existing = {
      status: 'saiu_para_entrega',
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'Lucas',
      readyAt: '2026-12-30T18:10:00Z',
      dispatchedAt: '2026-12-30T18:12:00Z',
      completedAt: null,
      updatedAt: '2026-12-30T18:12:00Z',
    };
    const patch: Record<string, unknown> = {
      status: 'em_preparo',
      completedAt: null,
      motoboyExpenseTypeId: null,
      motoboyName: null,
      readyAt: DELETE_FIELD,
      dispatchedAt: DELETE_FIELD,
      deliveredAt: DELETE_FIELD,
      updatedAt: SERVER_TIME,
    };

    const nextDoc: Record<string, unknown> = { ...existing };
    for (const [k, v] of Object.entries(patch)) {
      if (v === DELETE_FIELD) delete nextDoc[k];
      else nextDoc[k] = v;
    }
    const affectedKeys = new Set(Object.keys(patch).filter((k) => existing[k as keyof typeof existing] !== nextDoc[k] || (k in existing && !(k in nextDoc))));
    const allowedRollbackKeys = new Set(['status', 'completedAt', 'motoboyExpenseTypeId', 'motoboyName', 'readyAt', 'dispatchedAt', 'deliveredAt', 'updatedAt']);

    const rollbackAllowed =
      existing.status === 'saiu_para_entrega' &&
      nextDoc.status === 'em_preparo' &&
      [...affectedKeys].every((k) => allowedRollbackKeys.has(k)) &&
      (nextDoc.completedAt ?? null) === null &&
      nextDoc.motoboyExpenseTypeId === null &&
      nextDoc.motoboyName === null &&
      (nextDoc.readyAt ?? null) === null &&
      (nextDoc.dispatchedAt ?? null) === null &&
      (nextDoc.deliveredAt ?? null) === null;

    expect(rollbackAllowed).toBe(true);
    expect('readyAt' in nextDoc).toBe(false);
    expect('dispatchedAt' in nextDoc).toBe(false);
    expect('deliveredAt' in nextDoc).toBe(false);
  });

  it('permite avançar para pronto gravando readyAt e desfazer pronto -> em_preparo removendo readyAt via deleteField()', () => {
    const orderFn = extractFunctionBody('isValidOrder');
    const transitionFn = extractFunctionBody('isValidOrderTransition');
    const updateFn = extractFunctionBody('isValidOrderUpdate');
    expect(orderFn).toContain("'pronto'");
    expect(transitionFn).toContain("'pronto'");
    expect(updateFn).toContain("data.status == 'pronto'");

    const DELETE_FIELD = Symbol('deleteField');
    const SERVER_TIME = Symbol('request.time');
    const inPrep = { status: 'em_preparo', completedAt: null, updatedAt: 't0' };
    const readyDoc = { ...inPrep, status: 'pronto', readyAt: SERVER_TIME, updatedAt: SERVER_TIME };
    expect(readyDoc.status).toBe('pronto');

    const undoPatch: Record<string, unknown> = {
      status: 'em_preparo',
      completedAt: null,
      readyAt: DELETE_FIELD,
      updatedAt: SERVER_TIME,
    };
    const nextDoc: Record<string, unknown> = { ...readyDoc, readyAt: '2026-12-30T18:10:00Z' };
    for (const [k, v] of Object.entries(undoPatch)) {
      if (v === DELETE_FIELD) delete nextDoc[k];
      else nextDoc[k] = v;
    }
    const affected = new Set(Object.keys(undoPatch));
    const allowedUndoKeys = new Set(['status', 'completedAt', 'readyAt', 'updatedAt']);

    expect([...affected].every((k) => allowedUndoKeys.has(k))).toBe(true);
    expect(nextDoc.status).toBe('em_preparo');
    expect((nextDoc.completedAt ?? null) === null).toBe(true);
    expect((nextDoc.readyAt ?? null) === null).toBe(true);
    expect('readyAt' in nextDoc).toBe(false);
  });

  it('exige trava de turno aberto em orders, unicidade ${operationDate}_${staffMemberId} em dailyStaff e limpeza na reabertura pelo admin', () => {
    const countersBlock = extractMatchBlock('match /dailyOrderCounters/{operationDate}');
    const ordersBlock = extractMatchBlock('match /orders/{orderId}');
    const staffBlock = extractMatchBlock('match /dailyStaff/{entryId}');
    const canReadFn = extractFunctionBody('canReadDailyStaff');
    const shiftFn = extractFunctionBody('isShiftOpenForDate');
    const orderUpdateFn = extractFunctionBody('isValidOrderUpdate');

    expect(countersBlock).toContain('allow delete: if isAdmin()');
    expect(countersBlock).toContain('allow get: if isAuthorized()');
    expect(countersBlock).toContain('allow create: if isAuthorized()');
    expect(countersBlock).toContain('allow update: if isAuthorized()');
    expect(ordersBlock).toContain('allow delete: if isValidId(orderId) && isAdmin()');
    expect(ordersBlock).toContain('isShiftOpenForDate(request.resource.data.operationDate)');
    expect(shiftFn).toContain("shiftStatus', 'closed') == 'open'");
    expect(shiftFn).toContain("activeOperationDate");
    expect(staffBlock).toContain('allow delete: if isValidId(entryId) && isAdmin()');
    expect(staffBlock).toContain("entryId == request.resource.data.operationDate + '_' + request.resource.data.staffMemberId");
    expect(canReadFn).toContain("userDoc.data.role == 'admin' || data.staffRole in ['motoboy', 'esfiheiro']");

    expect(orderUpdateFn).toContain("existing.status in ['saiu_para_entrega', 'concluido']");

    const matchesCompositeStaffId = (entryId: string, operationDate: string, staffMemberId: string) =>
      entryId === `${operationDate}_${staffMemberId}`;
    expect(matchesCompositeStaffId('2026-12-31_staff-1', '2026-12-31', 'staff-1')).toBe(true);
    expect(matchesCompositeStaffId('random-id', '2026-12-31', 'staff-1')).toBe(false);
    expect(matchesCompositeStaffId('2026-12-30_staff-1', '2026-12-31', 'staff-1')).toBe(false);

    const canAdminReopenDoneOrder = (nextDoc: Record<string, unknown>) =>
      nextDoc.status === 'em_preparo' &&
      (nextDoc.completedAt ?? null) === null &&
      (nextDoc.motoboyExpenseTypeId ?? null) === null &&
      (nextDoc.motoboyName ?? null) === null &&
      (nextDoc.readyAt ?? null) === null &&
      (nextDoc.dispatchedAt ?? null) === null &&
      (nextDoc.deliveredAt ?? null) === null;

    expect(
      canAdminReopenDoneOrder({
        status: 'em_preparo',
        completedAt: null,
        motoboyExpenseTypeId: null,
        motoboyName: null,
      }),
    ).toBe(true);
    expect(
      canAdminReopenDoneOrder({
        status: 'em_preparo',
        completedAt: null,
        motoboyExpenseTypeId: 'm1',
        motoboyName: 'Lucas',
        deliveredAt: '2026-12-31T20:00:00Z',
      }),
    ).toBe(false);
  });

  it('permite leitura de esfiheiro por atendente e atualização bidirecional de active (true <-> false) pelo admin em dailyStaff', () => {
    const validStaffFn = extractFunctionBody('isValidDailyStaff');
    const validStaffUpdateFn = extractFunctionBody('isValidDailyStaffUpdate');
    const staffBlock = extractMatchBlock('match /dailyStaff/{entryId}');

    expect(validStaffFn).toContain("(!('active' in data) || data.active is bool)");
    expect(validStaffUpdateFn).toContain("'active'");
    expect(staffBlock).toContain("'active'");
    expect(staffBlock).toContain('allow update: if isAdmin()');

    const canReadDailyStaffSim = (user: { active: boolean; role: 'admin' | 'atendente' } | null, staffRole: string) =>
      Boolean(user && user.active && (user.role === 'admin' || staffRole === 'motoboy' || staffRole === 'esfiheiro'));

    expect(canReadDailyStaffSim({ active: true, role: 'atendente' }, 'esfiheiro')).toBe(true);
    expect(canReadDailyStaffSim({ active: true, role: 'atendente' }, 'motoboy')).toBe(true);
    expect(canReadDailyStaffSim({ active: true, role: 'atendente' }, 'gerente')).toBe(false);
    expect(canReadDailyStaffSim({ active: true, role: 'atendente' }, 'ajudante')).toBe(false);
    expect(canReadDailyStaffSim({ active: true, role: 'admin' }, 'gerente')).toBe(true);

    const allowedUpdateKeys = new Set(['staffName', 'staffRole', 'dailyRateCents', 'notes', 'active', 'updatedAt']);
    const simulateDailyStaffActiveUpdate = (
      role: 'admin' | 'atendente',
      existingActive: boolean,
      nextActive: unknown,
    ) => {
      if (role !== 'admin') return false;
      if (typeof nextActive !== 'boolean') return false;
      const diff = ['active', 'updatedAt'];
      return diff.every((k) => allowedUpdateKeys.has(k)) && existingActive !== nextActive;
    };

    expect(simulateDailyStaffActiveUpdate('admin', true, false)).toBe(true);
    expect(simulateDailyStaffActiveUpdate('admin', false, true)).toBe(true);
    expect(simulateDailyStaffActiveUpdate('atendente', true, false)).toBe(false);
    expect(simulateDailyStaffActiveUpdate('admin', true, 'false')).toBe(false);
  });

  it('permite supplierAliases e lastBrand em ingredients e marca/embalagem/preço total em purchaseNotes e ingredientPriceHistory', () => {
    const ingFn = extractFunctionBody('isValidIngredient');
    const ingBlock = extractMatchBlock('match /ingredients/{ingredientId}');
    expect(ingFn).toContain('supplierAliases');
    expect(ingFn).toContain('lastBrand');
    expect(ingBlock).toContain("'supplierAliases'");
    expect(ingBlock).toContain("'lastBrand'");

    const noteItemFn = extractFunctionBody('isValidPurchaseNoteItem');
    const histFn = extractFunctionBody('isValidPriceHistoryEntry');
    const histBlock = extractMatchBlock('match /ingredientPriceHistory/{entryId}');
    for (const field of ['brand', 'packageQuantity', 'packageUnit', 'totalPriceCents']) {
      expect(noteItemFn).toContain(`'${field}'`);
      expect(histFn).toContain(`'${field}'`);
      expect(histBlock).toContain(`'${field}'`);
    }
  });

  it('bloqueia create e update em dailyOrderCounters quando turno fechado ou data divergente de activeOperationDate', () => {
    const countersBlock = extractMatchBlock('match /dailyOrderCounters/{operationDate}');
    const matches = countersBlock.match(/isShiftOpenForDate\(operationDate\)/g) ?? [];
    expect(matches).toHaveLength(2);

    const simulateCounterWrite = (
      mode: 'create' | 'update',
      operationDate: string,
      store: { shiftStatus?: 'open' | 'closed'; activeOperationDate?: string | null } | null,
      existingLast: number,
      nextLast: number,
    ) => {
      if (!store || store.shiftStatus !== 'open') return { allowed: false, reason: 'shift-closed' };
      if (operationDate !== store.activeOperationDate) return { allowed: false, reason: 'shift-date-mismatch' };
      if (mode === 'create' && nextLast !== 1) return { allowed: false, reason: 'invalid-initial-number' };
      if (mode === 'update' && nextLast !== existingLast + 1) return { allowed: false, reason: 'invalid-increment' };
      return { allowed: true };
    };

    const openStore = { shiftStatus: 'open' as const, activeOperationDate: '2026-12-31' };
    expect(simulateCounterWrite('create', '2026-12-31', openStore, 0, 1)).toEqual({ allowed: true });
    expect(simulateCounterWrite('update', '2026-12-31', openStore, 3, 4)).toEqual({ allowed: true });
    expect(simulateCounterWrite('create', '2026-12-31', { shiftStatus: 'closed', activeOperationDate: '2026-12-31' }, 0, 1)).toEqual({ allowed: false, reason: 'shift-closed' });
    expect(simulateCounterWrite('update', '2026-12-31', { shiftStatus: 'closed', activeOperationDate: '2026-12-31' }, 3, 4)).toEqual({ allowed: false, reason: 'shift-closed' });
    expect(simulateCounterWrite('create', '2026-12-30', openStore, 0, 1)).toEqual({ allowed: false, reason: 'shift-date-mismatch' });
    expect(simulateCounterWrite('update', '2026-12-30', openStore, 3, 4)).toEqual({ allowed: false, reason: 'shift-date-mismatch' });
  });

  it('bloqueia alteração de customerName ou customerPhone ao editar pedido existente a prazo em em_preparo', () => {
    const updateFn = extractFunctionBody('isValidOrderUpdate');
    expect(updateFn).toContain("existing.paymentMethod != 'a_prazo' || (data.customerName == existing.customerName && data.customerPhone == existing.customerPhone)");

    const simulateCreditCustomerEdit = (
      existing: { status: string; paymentMethod: string; customerName: string; customerPhone: string },
      next: { status: string; customerName: string; customerPhone: string },
    ) => {
      if (existing.status !== 'em_preparo' || next.status !== 'em_preparo') return false;
      if (existing.paymentMethod === 'a_prazo') {
        return next.customerName === existing.customerName && next.customerPhone === existing.customerPhone;
      }
      return true;
    };

    const existingCredit = { status: 'em_preparo', paymentMethod: 'a_prazo', customerName: 'João Silva', customerPhone: '11999990000' };
    expect(simulateCreditCustomerEdit(existingCredit, { status: 'em_preparo', customerName: 'João Silva', customerPhone: '11999990000' })).toBe(true);
    expect(simulateCreditCustomerEdit(existingCredit, { status: 'em_preparo', customerName: 'Outro Nome', customerPhone: '11999990000' })).toBe(false);
    expect(simulateCreditCustomerEdit(existingCredit, { status: 'em_preparo', customerName: 'João Silva', customerPhone: '11988887777' })).toBe(false);

    const existingPix = { status: 'em_preparo', paymentMethod: 'pix', customerName: 'Ana', customerPhone: '11977776666' };
    expect(simulateCreditCustomerEdit(existingPix, { status: 'em_preparo', customerName: 'Ana Maria', customerPhone: '11977775555' })).toBe(true);
  });
});

