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

  it('permite edição apenas em_preparo, bloqueia reabertura de terminais e restringe exclusões a admin', () => {
    expect(RULES_CONTENT).toContain('isValidOrderTransition(existing().status, incoming().status)');
    expect(RULES_CONTENT).toContain("existing().status == 'em_preparo' && incoming().status == 'em_preparo'");
    expect(RULES_CONTENT).toContain('allow delete: if isValidId(orderId) && isAdmin();');
    expect(RULES_CONTENT).toContain('allow delete: if false;');
  });
});
