import { describe, expect, it } from 'vitest';
import { buildTestPrintOrder } from './testPrintOrder';

describe('testPrintOrder', () => {
  it('gera um pedido compacto válido para teste rápido de impressão térmica', () => {
    const order = buildTestPrintOrder('owner-123');

    expect(order.orderNumber).toBe('TESTE');
    expect(order.ownerId).toBe('owner-123');
    expect(order.fulfillmentType).toBe('retirada');
    expect(order.items).toHaveLength(1);
    expect(order.subtotalCents).toBe(650);
    expect(order.totalCents).toBe(650);
    expect(order.operationDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
