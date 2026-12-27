import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import { useOrderMotoboyDispatch } from './useOrderMotoboyDispatch';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord-1',
    orderNumber: '1900-01',
    operationDate: '2026-12-27',
    status: 'em_preparo',
    channel: 'loja',
    fulfillmentType: 'delivery',
    items: [],
    customerName: 'Ana',
    customerPhone: '12991234567',
    address: { street: 'Rua 1', number: '10', neighborhood: 'Centro', complement: '' },
    subtotalCents: 2000,
    deliveryFeeCents: 500,
    totalCents: 2500,
    paymentMethod: 'pix',
    changeForCents: null,
    changeDueCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-27T19:00:00.000Z',
    updatedAt: '2026-12-27T19:00:00.000Z',
    ...overrides,
  };
}

function makeMotoboy(id: string, name: string, expenseTypeId = `et-${id}`): DailyExpense {
  return {
    id,
    operationDate: '2026-12-27',
    expenseTypeId,
    expenseName: name,
    expenseRole: 'motoboy',
    amountCents: 0,
    notes: '',
    ownerId: 'u1',
    createdAt: '2026-12-27T18:00:00.000Z',
    updatedAt: '2026-12-27T18:00:00.000Z',
  };
}

describe('useOrderMotoboyDispatch', () => {
  it('seleciona único motoboy automaticamente e evita duplicidade ou soma apenas a diferença após reabertura', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'et-joao')];

    const sameFeeOrder = makeOrder({ id: 'o-same', deliveryFeeCents: 500, motoboyFeeAppliedCents: 500 });
    const higherFeeOrder = makeOrder({ id: 'o-diff', deliveryFeeCents: 800, motoboyFeeAppliedCents: 500 });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [sameFeeOrder, higherFeeOrder], motoboys, changeStatus, incrementMotoboyFee }),
    );

    await act(async () => {
      result.current.handleChangeStatus('o-same', 'saiu_para_entrega');
    });
    expect(changeStatus).toHaveBeenCalledWith('o-same', 'saiu_para_entrega', {
      expenseTypeId: 'et-joao', name: 'João', feeAppliedCents: 500,
    });
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-1', 0);

    changeStatus.mockClear();
    incrementMotoboyFee.mockClear();

    await act(async () => {
      result.current.handleChangeStatus('o-diff', 'saiu_para_entrega');
    });
    expect(changeStatus).toHaveBeenCalledWith('o-diff', 'saiu_para_entrega', {
      expenseTypeId: 'et-joao', name: 'João', feeAppliedCents: 800,
    });
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-1', 300);
  });

  it('abre modal quando há dois ou mais motoboys e confirma o escolhido', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João'), makeMotoboy('de-2', 'Pedro')];
    const order = makeOrder();

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus, incrementMotoboyFee }),
    );

    act(() => {
      result.current.handleChangeStatus('ord-1', 'saiu_para_entrega');
    });
    expect(result.current.pendingPick?.options).toHaveLength(2);

    await act(async () => {
      result.current.confirmMotoboy(motoboys[1]);
    });
    expect(result.current.pendingPick).toBeNull();
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-2', 500);
  });
});
