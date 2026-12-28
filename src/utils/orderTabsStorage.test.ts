import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import {
  EMPTY_ORDER_TABS_STATE,
  loadOrderTabsState,
  orderToDraft,
  saveOrderTabsState,
} from './orderTabsStorage';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const BASE_ORDER: Order = {
  id: 'o1',
  orderNumber: '1930-00',
  operationDate: '2026-12-22',
  status: 'em_preparo',
  channel: 'ifood',
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
  customerName: 'Ana',
  customerPhone: '12999998888',
  address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1300,
  deliveryFeeCents: 600,
  discountCents: 200,
  appNetProfitCents: 1550,
  appCustomerPaidCents: 2290,
  totalCents: 950,
  paymentMethod: 'dinheiro',
  changeForCents: 5000,
  changeDueCents: 3300,
  notes: 'Sem cebola',
  ownerId: 'u1',
  createdAt: '2026-12-22T22:30:00.000Z',
  updatedAt: '2026-12-22T22:30:00.000Z',
};

describe('orderTabsStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('converte pedido em rascunho preservando zona correspondente, taxa avulsa, troco e repasse', () => {
    const matchedDraft = orderToDraft(BASE_ORDER, ZONES);
    expect(matchedDraft.selectedZoneId).toBe('z1');
    expect(matchedDraft.customFeeText).toBe('');
    expect(matchedDraft.paymentMethod).toBe('ifood');
    expect(matchedDraft.changeForText).toBe('');
    expect(matchedDraft.discountText).toBe('2,00');
    expect(matchedDraft.appNetProfitText).toBe('15,50');
    expect(matchedDraft.appCustomerPaidText).toBe('22,90');

    const storeDraft = orderToDraft({ ...BASE_ORDER, channel: 'loja' }, ZONES);
    expect(storeDraft.paymentMethod).toBe('dinheiro');
    expect(storeDraft.changeForText).toBe('50,00');

    const customDraft = orderToDraft({ ...BASE_ORDER, deliveryFeeCents: 950 }, ZONES);
    expect(customDraft.selectedZoneId).toBe('custom');
    expect(customDraft.customFeeText).toBe('9,50');

    const pickupDraft = orderToDraft({ ...BASE_ORDER, fulfillmentType: 'retirada', deliveryFeeCents: 0 }, ZONES);
    expect(pickupDraft.selectedZoneId).toBe('');
  });

  it('carrega abas válidas, corrige activeTabId ausente e ignora erros de storage', () => {
    localStorage.setItem('tabs-test', JSON.stringify({
      tabs: [{ id: 't1', fallbackLabel: 'Pedido 1', draft: { customerName: 'João' } }],
      activeTabId: 'missing',
      nextSequence: 1,
    }));
    const loaded = loadOrderTabsState('tabs-test');
    expect(loaded.activeTabId).toBe('t1');
    expect(loaded.nextSequence).toBe(2);
    expect(loaded.tabs[0].draft.customerName).toBe('João');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(() => saveOrderTabsState(EMPTY_ORDER_TABS_STATE, 'tabs-test')).not.toThrow();
    expect(loadOrderTabsState('nonexistent')).toEqual(EMPTY_ORDER_TABS_STATE);
  });
});
