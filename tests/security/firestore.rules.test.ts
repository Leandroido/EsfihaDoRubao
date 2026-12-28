import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const RULES_CONTENT = readFileSync('firestore.rules', 'utf8');

describe('firestore.rules invariants', () => {
  it('nega acesso global por padrão', () => {
    expect(RULES_CONTENT).toContain('match /{document=**}');
    expect(RULES_CONTENT).toContain('allow read, write: if false;');
  });

  it('exige conta Google verificada e lista de convidados ativa sem e-mail hardcoded', () => {
    expect(RULES_CONTENT).toContain("request.auth.token.firebase.sign_in_provider == 'google.com'");
    expect(RULES_CONTENT).toContain('request.auth.token.email_verified == true');
    expect(RULES_CONTENT).toContain('match /invitedUsers/{inviteEmail}');
    expect(RULES_CONTENT).not.toMatch(/@gmail\.com/);
    expect(RULES_CONTENT).toContain('isPrimaryOwner');
    expect(RULES_CONTENT).toContain('primaryOwner');
    expect(RULES_CONTENT).toContain('inviteEmail != userEmail()');
  });

  it('protege todas as coleções operacionais com autorização, hasOnly e validação financeira', () => {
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
    ];
    for (const pattern of collections) {
      expect(RULES_CONTENT).toContain(pattern);
    }
    expect(RULES_CONTENT).toContain('isAuthorized()');
    expect(RULES_CONTENT).toContain('isAdmin()');
    expect(RULES_CONTENT).toContain('affectedKeys().hasOnly');
    expect(RULES_CONTENT).toContain('discountCents');
    expect(RULES_CONTENT).toContain('item.unitPriceCents is int && item.unitPriceCents >= 0');
    expect(RULES_CONTENT).toContain("data.fulfillmentType in ['delivery', 'retirada']");
    expect(RULES_CONTENT).toContain("!('code' in data) || (data.code is string && data.code.size() <= 20)");
  });

  it('permite edição apenas em_preparo, endurece /orders e restringe exclusões e reabertura terminal a admin', () => {
    const ordersBlock = RULES_CONTENT.slice(
      RULES_CONTENT.indexOf('match /orders/{orderId}'),
      RULES_CONTENT.indexOf('match /customers/{phoneKey}'),
    );
    expect(ordersBlock).toContain('isValidOrder(incoming())');
    expect(ordersBlock).toContain('incoming().ownerId == request.auth.uid');
    expect(ordersBlock).toContain("incoming().status == 'em_preparo'");
    expect(ordersBlock).toContain('incoming().keys().hasAll');
    expect(ordersBlock).toContain('incoming().keys().hasOnly');
    expect(ordersBlock).toContain('isValidOrderTransition(existing().status, incoming().status)');
    expect(ordersBlock).toContain("existing().status in ['em_preparo', 'saiu_para_entrega']");
    expect(ordersBlock).toContain('allow delete: if isValidId(orderId) && isAdmin();');
    expect(RULES_CONTENT).toContain('isAppChannel(data)');
    expect(RULES_CONTENT).toContain('data.paymentMethod == data.channel');
    expect(RULES_CONTENT).toContain('data.appNetProfitCents - data.deliveryFeeCents');
    expect(RULES_CONTENT).toContain('appCustomerPaidCents');
    expect(RULES_CONTENT).toContain("existing().fulfillmentType == 'retirada'");
    expect(RULES_CONTENT).toContain("incoming().status == 'cancelado'");
    expect(RULES_CONTENT).toContain('incoming().motoboyFeeAppliedCents == 0');
    expect(RULES_CONTENT).toContain('existing().expenseRole == \'motoboy\'');
    expect(RULES_CONTENT).toContain('allow delete: if false;');
  });
});
