import { describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { OrderDraft } from '@/src/types/order';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';
import {
  buildCustomerDraftOverrides,
  buildValidatedOrderPayload,
  resolveDraftDeliveryFeeCents,
} from './orderTabsSubmitHelpers';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const SAMPLE_DRAFT: OrderDraft = {
  ...EMPTY_ORDER_DRAFT,
  customerName: 'Ana Paula',
  customerPhone: '11999990000',
  selectedZoneId: 'z1',
  address: { ...EMPTY_ORDER_DRAFT.address, street: 'Rua A', number: '10', neighborhood: 'Centro' },
  items: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitPriceCents: 650, notes: '' }],
};

describe('orderTabsSubmitHelpers', () => {
  it('resolveDraftDeliveryFeeCents zera taxa em retirada e resolve bairro ou taxa manual', () => {
    expect(resolveDraftDeliveryFeeCents({ ...SAMPLE_DRAFT, fulfillmentType: 'retirada' }, ZONES)).toBe(0);
    expect(resolveDraftDeliveryFeeCents(SAMPLE_DRAFT, ZONES)).toBe(700);
    expect(resolveDraftDeliveryFeeCents({ ...SAMPLE_DRAFT, selectedZoneId: 'custom', customFeeText: '9,50' }, ZONES)).toBe(950);
  });

  it('buildCustomerDraftOverrides vincula bairro cadastrado ou preenche taxa manual', () => {
    const matchedCenter: CustomerLookupResult = {
      customerName: 'Ana', customerPhone: '11999990000', deliveryFeeCents: 700, deliveryNotes: 'Portão azul',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' }, source: 'customer',
    };
    const centerDraft = buildCustomerDraftOverrides('', '', matchedCenter, ZONES);
    expect(centerDraft.selectedZoneId).toBe('z1');
    expect(centerDraft.customerDeliveryNotes).toBe('Portão azul');

    const matchedOther = { ...matchedCenter, address: { ...matchedCenter.address, neighborhood: 'Bairro Novo' }, deliveryFeeCents: 1200 };
    const customDraft = buildCustomerDraftOverrides('Ana Editada', '11888887777', matchedOther, ZONES);
    expect(customDraft.selectedZoneId).toBe('custom');
    expect(customDraft.customFeeText).toBe('12,00');
    expect(customDraft.customerName).toBe('Ana Editada');
  });

  it('buildValidatedOrderPayload valida desconto, lucro presumido de app e sobrescrita de nome', () => {
    const invalidDiscount = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, discountText: 'abc' }, deliveryFeeCents: 700, changeForCents: null,
    });
    expect(invalidDiscount).toEqual({ payload: null, error: 'Informe um desconto válido.' });

    const invalidProfit = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: 'ifood', appNetProfitText: 'xyz' }, deliveryFeeCents: 700, changeForCents: null,
    });
    expect(invalidProfit).toEqual({ payload: null, error: 'Informe um valor válido para o lucro presumido do app.' });

    const valid = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: '99', appNetProfitText: '18,50', discountText: '1,00' },
      deliveryFeeCents: 700,
      changeForCents: null,
      customerNameOverride: 'Ana Cadastro',
    });
    expect(valid.error).toBeNull();
    expect(valid.payload?.customerName).toBe('Ana Cadastro');
    expect(valid.payload?.discountCents).toBe(100);
    expect(valid.payload?.appNetProfitCents).toBe(1850);
  });
});
