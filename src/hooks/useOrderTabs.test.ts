import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeliveryZone, Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import { ORDER_TABS_STORAGE_KEY } from '@/src/utils/orderTabsHelpers';
import { useOrderTabs } from './useOrderTabs';

const { createOrderMock, updateOrderMock } = vi.hoisted(() => ({
  createOrderMock: vi.fn(async (_ownerId: string, input: Record<string, unknown>) => ({
    ...input,
    id: 'ord-1',
    orderNumber: '1900-00',
    operationDate: '2026-12-21',
    status: 'em_preparo',
    subtotalCents: 1300,
    totalCents: 2000,
    changeDueCents: 0,
    ownerId: 'u1',
    createdAt: '2026-12-21T22:00:00.000Z',
    updatedAt: '2026-12-21T22:00:00.000Z',
  })),
  updateOrderMock: vi.fn(async (meta: Record<string, unknown>, input: Record<string, unknown>) => ({
    ...input,
    id: meta.id,
    orderNumber: meta.orderNumber,
    operationDate: meta.operationDate,
    status: 'em_preparo',
    subtotalCents: 650,
    totalCents: 650,
    changeDueCents: 0,
    ownerId: meta.ownerId,
    createdAt: meta.createdAt,
    updatedAt: '2026-12-27T12:00:00.000Z',
  })),
}));

vi.mock('@/src/services/orderService', () => ({
  createOrder: createOrderMock,
  updateOrder: updateOrderMock,
}));

const PRODUCT: Product = {
  id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650,
  active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
};
const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('useOrderTabs', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('mantém rascunhos separados por aba, persiste em localStorage e fecha a aba ao salvar pedido', async () => {
    const { result } = renderHook(() => useOrderTabs('u1', ZONES));
    expect(result.current.tabs).toHaveLength(0);

    act(() => { result.current.openTab('Pedro'); });
    act(() => {
      result.current.addProduct(PRODUCT);
      result.current.addProduct(PRODUCT);
      result.current.selectZone('z1');
      result.current.updateAddress('street', 'Rua A');
      result.current.updateAddress('number', '10');
      result.current.setPaymentMethod('dinheiro');
      result.current.updateField('changeForText', '50,00');
    });

    act(() => { result.current.openTab(''); });
    expect(result.current.tabs).toHaveLength(2);
    expect(result.current.activeTab?.fallbackLabel).toBe('Pedido 2');
    expect(result.current.draft.items).toHaveLength(0);

    const saved = JSON.parse(localStorage.getItem(ORDER_TABS_STORAGE_KEY) ?? '{}');
    expect(saved.tabs).toHaveLength(2);

    const pedroTabId = result.current.tabs[0].id;
    act(() => { result.current.selectTab(pedroTabId); });
    expect(result.current.totals.totalCents).toBe(2000);
    expect(result.current.totals.changeDueCents).toBe(3000);

    let created = null;
    await act(async () => { created = await result.current.submitOrder(); });
    expect(created).not.toBeNull();
    expect(result.current.tabs).toHaveLength(1);
    expect(result.current.activeTab?.fallbackLabel).toBe('Pedido 2');
  });

  it('permite editar valor unitário, alternar brinde, desconto e limpar mantendo nome da aba', () => {
    const { result } = renderHook(() => useOrderTabs('u1', ZONES));
    act(() => { result.current.openTab('Maria'); });
    act(() => {
      result.current.addProduct(PRODUCT);
      result.current.updateItemUnitPrice('p1', 500);
    });
    expect(result.current.totals.subtotalCents).toBe(500);

    act(() => { result.current.toggleItemGift('p1'); });
    expect(result.current.draft.items[0].isGift).toBe(true);
    expect(result.current.draft.items[0].unitPriceCents).toBe(0);

    act(() => {
      result.current.toggleItemGift('p1');
      result.current.updateField('discountText', '1,50');
    });
    expect(result.current.totals.totalCents).toBe(500);

    act(() => { result.current.resetDraft(); });
    expect(result.current.draft.items).toHaveLength(0);
    expect(result.current.draft.customerName).toBe('Maria');
  });

  it('salva o rascunho em localStorage ao receber visibilitychange hidden', () => {
    const { result } = renderHook(() => useOrderTabs('u1', ZONES));
    act(() => { result.current.openTab('Lucas'); });
    localStorage.clear();

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });

    const flushed = JSON.parse(localStorage.getItem(ORDER_TABS_STORAGE_KEY) ?? '{}');
    expect(flushed.tabs).toHaveLength(1);
    expect(flushed.tabs[0].draft.customerName).toBe('Lucas');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('edita pedido existente e diferencia erro de permissão/status de erro de conexão', async () => {
    const legacyOrder = {
      id: 'ord-edit', orderNumber: '1910-00', operationDate: '2026-12-27', status: 'em_preparo',
      fulfillmentType: 'retirada',
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 1 }],
      customerName: 'Ana', customerPhone: '', address: { street: '', number: '', neighborhood: '' },
      subtotalCents: 650, deliveryFeeCents: 0, totalCents: 650, paymentMethod: 'pix',
      changeForCents: null, changeDueCents: 0, ownerId: 'u1', createdAt: '', updatedAt: '',
    } as unknown as Order;

    const { result } = renderHook(() => useOrderTabs('u1', ZONES));
    act(() => { result.current.openEditTab(legacyOrder); });

    updateOrderMock.mockRejectedValueOnce(new Error(JSON.stringify({ error: 'Missing or insufficient permissions.' })));
    let saved = null;
    await act(async () => { saved = await result.current.submitOrder(); });
    expect(saved).toBeNull();
    expect(result.current.error).toContain('Em preparo');
    expect(result.current.error).not.toContain('conexão');

    await act(async () => { saved = await result.current.submitOrder(); });
    expect(saved).not.toBeNull();
    expect(updateOrderMock).toHaveBeenCalledTimes(2);
    expect(result.current.tabs).toHaveLength(0);
  });

  it('atualiza o total imediatamente ao editar valor presumido de pedido 99', () => {
    const order99: Order = {
      id: 'ord-99', orderNumber: '1200-01', operationDate: '2026-12-28', status: 'em_preparo',
      channel: '99', fulfillmentType: 'delivery',
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 1, notes: '' }],
      customerName: 'Pedro', customerPhone: '',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      subtotalCents: 650, deliveryFeeCents: 700, discountCents: 50, appNetProfitCents: 1300, totalCents: 1300,
      paymentMethod: '99', changeForCents: null, changeDueCents: 0, notes: '',
      ownerId: 'u1', createdAt: '', updatedAt: '',
    };

    const { result } = renderHook(() => useOrderTabs('u1', ZONES));
    act(() => { result.current.openEditTab(order99); });
    expect(result.current.totals.totalCents).toBe(1300);

    act(() => { result.current.updateField('appNetProfitText', '12,00'); });
    expect(result.current.totals.discountCents).toBe(150);
    expect(result.current.totals.totalCents).toBe(1200);

    act(() => { result.current.updateField('appNetProfitText', '15,00'); });
    expect(result.current.totals.discountCents).toBe(-150);
    expect(result.current.totals.totalCents).toBe(1500);

    act(() => { result.current.updateField('appNetProfitText', ''); });
    expect(result.current.totals.discountCents).toBe(0);
    expect(result.current.totals.totalCents).toBe(1350);
  });
});
