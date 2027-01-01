import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Order } from '@/src/types/order';
import type { DailyStaffEntry } from '@/src/types/staff';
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

function makeMotoboy(id: string, name: string, staffMemberId = `et-${id}`): DailyStaffEntry {
  return {
    id,
    operationDate: '2026-12-27',
    staffMemberId,
    staffName: name,
    staffRole: 'motoboy',
    dailyRateCents: 8000,
    notes: '',
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-27T18:00:00.000Z',
    updatedAt: '2026-12-27T18:00:00.000Z',
  };
}

describe('useOrderMotoboyDispatch', () => {
  it('seleciona único motoboy automaticamente sem mexer nos gastos do dia', async () => {
    const changeStatus = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João', 'et-joao')];
    const order = makeOrder({ id: 'o-1', deliveryFeeCents: 500 });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus }),
    );

    await act(async () => {
      result.current.handleChangeStatus('o-1', 'saiu_para_entrega');
    });
    expect(changeStatus).toHaveBeenCalledWith('o-1', 'saiu_para_entrega', {
      expenseTypeId: 'et-joao', name: 'João',
    });
    expect(result.current.notice).toMatch(/saiu com João/i);
  });

  it('abre modal quando há dois ou mais motoboys e confirma o escolhido', async () => {
    const changeStatus = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João'), makeMotoboy('de-2', 'Pedro')];
    const order = makeOrder();

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus }),
    );

    act(() => {
      result.current.handleChangeStatus('ord-1', 'saiu_para_entrega');
    });
    expect(result.current.pendingPick?.options).toHaveLength(2);

    await act(async () => {
      result.current.confirmMotoboy(motoboys[1]);
    });
    expect(result.current.pendingPick).toBeNull();
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', {
      expenseTypeId: 'et-de-2', name: 'Pedro',
    });
  });

  it('permite selecionar motoboy em preparo e usa o escolhido ao sair para entrega sem abrir modal', async () => {
    const changeStatus = vi.fn(async () => true);
    const assignMotoboy = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];
    const order = makeOrder();

    const { result, rerender } = renderHook(
      ({ orders }) => useOrderMotoboyDispatch({ orders, motoboys, changeStatus, assignMotoboy }),
      { initialProps: { orders: [order] } },
    );

    act(() => { result.current.requestSelectMotoboy(order); });
    expect(result.current.pendingPick?.mode).toBe('assign');

    await act(async () => { result.current.confirmMotoboy(motoboys[1]); });
    expect(assignMotoboy).toHaveBeenCalledWith('ord-1', { expenseTypeId: 'm2', name: 'Pedro' });

    const preselectedOrder = makeOrder({ motoboyExpenseTypeId: 'm2', motoboyName: 'Pedro' });
    rerender({ orders: [preselectedOrder] });

    await act(async () => { result.current.handleChangeStatus('ord-1', 'saiu_para_entrega'); });
    expect(result.current.pendingPick).toBeNull();
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', { expenseTypeId: 'm2', name: 'Pedro' });
  });

  it('redireciona tentativa de concluir delivery em preparo para saiu_para_entrega antes de concluir', async () => {
    const changeStatus = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder();

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus }),
    );

    await act(async () => { result.current.handleChangeStatus('ord-1', 'concluido'); });
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', { expenseTypeId: 'm1', name: 'João' });
    expect(result.current.notice).toMatch(/Antes de concluir:/i);
  });

  it('permite trocar motoboy já vinculado diretamente', async () => {
    const changeStatus = vi.fn(async () => true);
    const assignMotoboy = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];
    const order = makeOrder({
      status: 'saiu_para_entrega',
      deliveryFeeCents: 700,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus, assignMotoboy }),
    );

    act(() => { result.current.requestSelectMotoboy(order); });
    await act(async () => { result.current.confirmMotoboy(motoboys[1]); });

    expect(assignMotoboy).toHaveBeenCalledWith('ord-1', { expenseTypeId: 'm2', name: 'Pedro' });
  });

  it('abre despacho sem motoboy quando não há motoboy ativo e orienta ao tentar pré-vincular', async () => {
    const changeStatus = vi.fn(async () => true);
    const order = makeOrder();

    const attendant = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys: [], changeStatus, isAdmin: false }),
    );
    act(() => { attendant.result.current.handleChangeStatus('ord-1', 'saiu_para_entrega'); });
    expect(attendant.result.current.pendingPick).toEqual({ order, options: [], mode: 'dispatch' });

    await act(async () => { attendant.result.current.confirmMotoboy(null); });
    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'saiu_para_entrega', null);
    expect(attendant.result.current.notice).toMatch(/saiu para entrega sem motoboy/i);

    act(() => { attendant.result.current.requestSelectMotoboy(order); });
    expect(attendant.result.current.noticeTone).toBe('warning');
    expect(attendant.result.current.notice).toMatch(/Peça ao administrador para inserir o motoboy/i);

    const admin = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys: [], changeStatus, isAdmin: true }),
    );
    act(() => { admin.result.current.requestSelectMotoboy(order); });
    expect(admin.result.current.notice).toMatch(/Insira o motoboy em Abrir o Serviço/i);
  });

  it('limpa o vínculo de motoboy ao cancelar pedido já atribuído', async () => {
    const changeStatus = vi.fn(async () => true);
    const motoboys = [makeMotoboy('de-1', 'João', 'm1')];
    const order = makeOrder({
      status: 'saiu_para_entrega',
      deliveryFeeCents: 700,
      motoboyExpenseTypeId: 'm1',
      motoboyName: 'João',
    });

    const { result } = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [order], motoboys, changeStatus }),
    );

    await act(async () => {
      result.current.handleChangeStatus('ord-1', 'cancelado');
    });

    expect(changeStatus).toHaveBeenCalledWith('ord-1', 'cancelado', null);
  });

  it('atribui automaticamente ou abre seleção ao despachar pedido em status pronto', async () => {
    const changeStatus = vi.fn(async () => true);
    const singleMotoboy = [makeMotoboy('de-1', 'João', 'et-joao')];
    const readyOrder = makeOrder({ id: 'o-ready', status: 'pronto' });

    const single = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [readyOrder], motoboys: singleMotoboy, changeStatus }),
    );
    await act(async () => {
      single.result.current.handleChangeStatus('o-ready', 'saiu_para_entrega');
    });
    expect(changeStatus).toHaveBeenCalledWith('o-ready', 'saiu_para_entrega', {
      expenseTypeId: 'et-joao',
      name: 'João',
    });

    const multiChangeStatus = vi.fn(async () => true);
    const twoMotoboys = [makeMotoboy('de-1', 'João', 'm1'), makeMotoboy('de-2', 'Pedro', 'm2')];
    const multi = renderHook(() =>
      useOrderMotoboyDispatch({ orders: [readyOrder], motoboys: twoMotoboys, changeStatus: multiChangeStatus }),
    );

    act(() => {
      multi.result.current.handleChangeStatus('o-ready', 'saiu_para_entrega');
    });
    expect(multi.result.current.pendingPick?.mode).toBe('dispatch');
    expect(multi.result.current.pendingPick?.options).toHaveLength(2);

    await act(async () => {
      multi.result.current.confirmMotoboy(twoMotoboys[1]);
    });
    expect(multiChangeStatus).toHaveBeenCalledWith('o-ready', 'saiu_para_entrega', {
      expenseTypeId: 'm2',
      name: 'Pedro',
    });
  });
});

