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

  it('permite selecionar motoboy em preparo e usa o escolhido ao sair para entrega sem abrir modal', async () => {
    const changeStatus = vi.fn(async () => true);
    const assignMotoboy = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];
    const order = makeOrder();

    const { result, rerender } = renderHook(
      ({ orders }) => useOrderMotoboyDispatch({ orders, motoboys, changeStatus, assignMotoboy, incrementMotoboyFee }),
      { initialProps: { orders: [order] } },
    );

    act(() => { result.current.requestSelectMotoboy(order); });
    expect(result.current.pendingPick?.mode).toBe('assign');

    await act(async () => { result.current.confirmMotoboy(motoboys[1]); });
    expect(assignMotoboy).toHaveBeenCalledWith('ord-1', { expenseTypeId: 'm2', name: 'Pedro', feeAppliedCents: 0 });
    expect(incrementMotoboyFee).not.toHaveBeenCalled();

    const preselectedOrder = makeOrder({ motoboyExpenseTypeId: 'm2', motoboyName: 'Pedro', motoboyFeeAppliedCents: 0 });
    rerender({ orders: [preselectedOrder] });

    await act(async () => { result.current.handleChangeStatus('ord-1', 'saiu_para_entrega'); });
    expect(result.current.pendingPick).toBeNull();
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', { expenseTypeId: 'm2', name: 'Pedro', feeAppliedCents: 500 });
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-2', 500);
  });

  it('redireciona tentativa de concluir delivery em preparo para saiu_para_entrega antes de concluir', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder();

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus, incrementMotoboyFee }),
    );

    await act(async () => { result.current.handleChangeStatus('ord-1', 'concluido'); });
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', { expenseTypeId: 'm1', name: 'João', feeAppliedCents: 500 });
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-1', 500);
    expect(result.current.notice).toMatch(/Antes de concluir:/i);
  });

  it('permite admin trocar motoboy com taxa já aplicada transferindo o valor nos gastos', async () => {
    const changeStatus = vi.fn(async () => true);
    const assignMotoboy = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const adjustMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];
    const order = makeOrder({
      status: 'saiu_para_entrega',
      deliveryFeeCents: 700,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
      motoboyFeeAppliedCents: 700,
    });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, isAdmin: true, changeStatus, assignMotoboy, incrementMotoboyFee, adjustMotoboyFee }),
    );

    act(() => { result.current.requestSelectMotoboy(order); });
    await act(async () => { result.current.confirmMotoboy(motoboys[1]); });

    expect(assignMotoboy).toHaveBeenCalledWith('ord-1', { expenseTypeId: 'm2', name: 'Pedro', feeAppliedCents: 700 });
    expect(adjustMotoboyFee).toHaveBeenCalledWith('de-1', -700);
    expect(incrementMotoboyFee).toHaveBeenCalledWith('de-2', 700);
  });

  it('bloqueia saída para entrega quando não há motoboy registrado para o dia', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const order = makeOrder();

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys: [], changeStatus, incrementMotoboyFee }),
    );

    await act(async () => {
      result.current.handleChangeStatus('ord-1', 'saiu_para_entrega');
    });

    expect(changeStatus).not.toHaveBeenCalled();
    expect(incrementMotoboyFee).not.toHaveBeenCalled();
    expect(result.current.noticeTone).toBe('warning');
    expect(result.current.notice).toMatch(/Registre um motoboy/i);
  });

  it('deduz a taxa do motoboy e limpa o vínculo ao cancelar pedido já atribuído', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const adjustMotoboyFee = vi.fn(async () => null);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder({
      status: 'saiu_para_entrega',
      deliveryFeeCents: 700,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
      motoboyFeeAppliedCents: 700,
    });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus, incrementMotoboyFee, adjustMotoboyFee }),
    );

    await act(async () => {
      result.current.handleChangeStatus('ord-1', 'cancelado');
    });

    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'cancelado', null);
    expect(adjustMotoboyFee).toHaveBeenCalledWith('de-1', -700);
    expect(result.current.notice).toMatch(/deduzida de João/i);

    adjustMotoboyFee.mockClear();
    await act(async () => {
      await result.current.deductMotoboyOnDelete(order);
    });
    expect(adjustMotoboyFee).toHaveBeenCalledWith('de-1', -700);
  });

  it('estorna diferença negativa quando taxa de entrega diminui após reabertura usando sync atômico', async () => {
    const changeStatus = vi.fn(async () => true);
    const incrementMotoboyFee = vi.fn(async () => null);
    const atomicOps = {
      syncStatus: vi.fn(async () => true),
      syncAssign: vi.fn(async () => true),
      syncDelete: vi.fn(async () => true),
    };
    const motoboys = [makeMotoboy('de-1', 'João', 'et-joao')];
    const reducedOrder = makeOrder({
      id: 'o-reduced',
      deliveryFeeCents: 400,
      motoboyExpenseTypeId: 'et-joao',
      motoboyName: 'João',
      motoboyFeeAppliedCents: 700,
    });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [reducedOrder], motoboys, changeStatus, incrementMotoboyFee, atomicOps }),
    );

    await act(async () => {
      result.current.handleChangeStatus('o-reduced', 'saiu_para_entrega');
    });

    expect(atomicOps.syncStatus).toHaveBeenCalledWith(
      'o-reduced',
      'saiu_para_entrega',
      { expenseTypeId: 'et-joao', name: 'João', feeAppliedCents: 400 },
      [{ entryId: 'de-1', deltaCents: -300 }],
    );
    expect(changeStatus).not.toHaveBeenCalled();
  });
});
