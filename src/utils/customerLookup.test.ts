import { describe, expect, it } from 'vitest';
import type { Order } from '@/src/types/order';
import { findLatestCustomerOrderByPhone, normalizePhoneDigits } from './customerLookup';

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: 'ord-1',
    orderNumber: '1900-00',
    operationDate: '2026-12-22',
    status: 'em_preparo',
    fulfillmentType: 'delivery',
    items: [],
    customerName: 'Ana',
    customerPhone: '(12) 99999-8888',
    address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
    subtotalCents: 1000,
    deliveryFeeCents: 700,
    totalCents: 1700,
    paymentMethod: 'pix',
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-20T18:00:00.000Z',
    updatedAt: '2026-12-20T18:00:00.000Z',
    ...overrides,
  };
}

describe('customerLookup', () => {
  it('normaliza telefone mantendo apenas dígitos', () => {
    expect(normalizePhoneDigits('(12) 98888-7766')).toBe('12988887766');
  });

  it('retorna null quando telefone tem menos de 8 dígitos', () => {
    const orders = [makeOrder({})];
    expect(findLatestCustomerOrderByPhone(orders, '9999-888')).toBeNull();
  });

  it('encontra o pedido mais recente ignorando formatação e DDD opcional', () => {
    const older = makeOrder({
      id: 'ord-old',
      customerName: 'Ana Antiga',
      customerPhone: '(12) 99999-8888',
      createdAt: '2026-12-10T18:00:00.000Z',
    });
    const newer = makeOrder({
      id: 'ord-new',
      customerName: 'Ana Atual',
      customerPhone: '12999998888',
      createdAt: '2026-12-22T18:00:00.000Z',
    });
    expect(findLatestCustomerOrderByPhone([older, newer], '99999-8888')?.id).toBe('ord-new');
    expect(findLatestCustomerOrderByPhone([newer, older], '(12) 99999-8888')?.customerName).toBe('Ana Atual');
  });
});
