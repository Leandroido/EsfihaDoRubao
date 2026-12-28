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

  it('buildValidatedOrderPayload valida desconto, exige valor presumido de app e calcula diferença automática', () => {
    const invalidDiscount = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, discountText: 'abc' }, deliveryFeeCents: 700, changeForCents: null,
    });
    expect(invalidDiscount).toEqual({ payload: null, error: 'Informe um desconto válido.' });

    const missingProfit = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: 'ifood', appNetProfitText: '' }, deliveryFeeCents: 700, changeForCents: null,
    });
    expect(missingProfit).toEqual({ payload: null, error: 'Informe o valor presumido para pedidos 99/iFood.' });

    const invalidProfit = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: 'ifood', appNetProfitText: 'xyz' }, deliveryFeeCents: 700, changeForCents: null,
    });
    expect(invalidProfit).toEqual({ payload: null, error: 'Informe um valor válido para o valor presumido do app.' });

    const lowerTarget = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: '99', appNetProfitText: '18,50', appCustomerPaidText: '24,90' },
      deliveryFeeCents: 700,
      changeForCents: 5000,
      customerNameOverride: 'Ana Cadastro',
    });
    expect(lowerTarget.error).toBeNull();
    expect(lowerTarget.payload?.customerName).toBe('Ana Cadastro');
    expect(lowerTarget.payload?.paymentMethod).toBe('99');
    expect(lowerTarget.payload?.changeForCents).toBeNull();
    expect(lowerTarget.payload?.discountCents).toBe(150);
    expect(lowerTarget.payload?.appNetProfitCents).toBe(1850);
    expect(lowerTarget.payload?.appCustomerPaidCents).toBe(2490);

    const invalidPaid = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: '99', appNetProfitText: '18,50', appCustomerPaidText: 'abc' },
      deliveryFeeCents: 700,
      changeForCents: null,
    });
    expect(invalidPaid).toEqual({ payload: null, error: 'Informe um valor válido para o valor pago pelo cliente no app.' });

    const higherTarget = buildValidatedOrderPayload({
      draft: { ...SAMPLE_DRAFT, channel: 'ifood', appNetProfitText: '30,00' },
      deliveryFeeCents: 700,
      changeForCents: null,
    });
    expect(higherTarget.error).toBeNull();
    expect(higherTarget.payload?.paymentMethod).toBe('ifood');
    expect(higherTarget.payload?.discountCents).toBe(-1000);
    expect(higherTarget.payload?.appNetProfitCents).toBe(3000);
  });
});
