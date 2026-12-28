import { describe, expect, it, vi } from 'vitest';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import { applyOrderMotoboyAssignment, deductOrderMotoboyFee } from './motoboyDispatchActions';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    orderNumber: '1900-01',
    operationDate: '2026-12-28',
    status: 'saiu_para_entrega',
    channel: 'loja',
    fulfillmentType: 'delivery',
    items: [],
    customerName: 'Ana',
    customerPhone: '12991234567',
    address: { street: 'Rua 1', number: '10', neighborhood: 'Centro', complement: '' },
    subtotalCents: 2000,
    deliveryFeeCents: 700,
    totalCents: 2700,
    paymentMethod: 'pix',
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-28T19:00:00.000Z',
    updatedAt: '2026-12-28T19:00:00.000Z',
    ...overrides,
  };
}

function makeMotoboy(id: string, name: string, expenseTypeId: string): DailyExpense {
  return {
    id,
    operationDate: '2026-12-28',
    expenseTypeId,
    expenseName: name,
    expenseRole: 'motoboy',
    amountCents: 1400,
    notes: '',
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  };
}

describe('motoboyDispatchActions', () => {
  it('deduz a taxa aplicada do motoboy quando pedido é cancelado ou excluído', async () => {
    const adjustMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder({ motoboyExpenseTypeId: 'm1', motoboyName: 'João', motoboyFeeAppliedCents: 700 });

    const res = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    expect(adjustMotoboyFee).toHaveBeenCalledWith('de-1', -700);
    expect(res).toEqual({ feeDeducted: 700, motoboyName: 'João', entryId: 'de-1', error: null });
  });

  it('não deduz quando não há taxa aplicada ao motoboy', async () => {
    const adjustMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder({ status: 'em_preparo', motoboyExpenseTypeId: 'm1', motoboyName: 'João', motoboyFeeAppliedCents: 0 });

    const res = await deductOrderMotoboyFee(order, motoboys, adjustMotoboyFee);
    expect(adjustMotoboyFee).not.toHaveBeenCalled();
    expect(res.feeDeducted).toBe(0);
  });

  it('vincula motoboy em preparo sem aplicar taxa e troca para admin após saída', async () => {
    const assignMotoboy = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const adjustMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];

    const prepRes = await applyOrderMotoboyAssignment({
      order: makeOrder({ status: 'em_preparo' }),
      motoboy: motoboys[0],
      motoboys,
      isAdmin: false,
      assignMotoboy,
      incrementMotoboyFee,
    });
    expect(assignMotoboy).toHaveBeenCalledWith('ord-1', { expenseTypeId: 'm1', name: 'João', feeAppliedCents: 0 });
    expect(prepRes.tone).toBe('info');

    const swapRes = await applyOrderMotoboyAssignment({
      order: makeOrder({ motoboyExpenseTypeId: 'm1', motoboyName: 'João', motoboyFeeAppliedCents: 700 }),
      motoboy: motoboys[1],
      motoboys,
      isAdmin: true,
      assignMotoboy,
      incrementMotoboyFee,
      adjustMotoboyFee,
    });
    expect(adjustMotoboyFee).toHaveBeenCalledWith('de-1', -700);
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-2', 700);
    expect(swapRes.tone).toBe('info');
  });
});
