import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Order, OrderDraft, OrderDraftTab } from '@/src/types/order';
import { EMPTY_ORDER_DRAFT } from '@/src/utils/orderDraftHelpers';
import { useNewOrderSubmit } from './useNewOrderSubmit';

const DRAFT: OrderDraft = {
  ...EMPTY_ORDER_DRAFT,
  customerName: 'Ana',
  customerPhone: '11999990000',
  items: [{ productId: 'p1', productName: 'Esfiha', quantity: 1, unitPriceCents: 650, notes: '' }],
};

const TAB: OrderDraftTab = { id: 'tab-1', fallbackLabel: 'Pedido 1', draft: DRAFT };

const SAVED_ORDER = { id: 'ord-1', orderNumber: '1900-01' } as Order;

function createParams(overrides: Partial<Parameters<typeof useNewOrderSubmit>[0]> = {}) {
  return {
    activeTab: TAB,
    draft: DRAFT,
    deliveryFeeCents: 700,
    printOnSave: true,
    isModalOpen: false,
    phoneInputRef: { current: null },
    zoneFocusRef: { current: vi.fn() },
    validateCurrentDraft: vi.fn(() => null),
    updateField: vi.fn(),
    setError: vi.fn(),
    closeTab: vi.fn(),
    submitOrder: vi.fn(async () => SAVED_ORDER),
    onGetCustomerRecordByPhone: vi.fn(async () => null),
    onOrderCreated: vi.fn(),
    onSuccessMessage: vi.fn(),
    ...overrides,
  };
}

describe('useNewOrderSubmit', () => {
  it('abre confirmação em venda a prazo sem cadastro e envia ao confirmar', async () => {
    const params = createParams({ draft: { ...DRAFT, paymentMethod: 'a_prazo' } });
    const { result } = renderHook(() => useNewOrderSubmit(params));

    await act(async () => { await result.current.handleSubmit(); });
    expect(result.current.creditConfirmOpen).toBe(true);
    expect(params.submitOrder).not.toHaveBeenCalled();

    await act(async () => { result.current.handleConfirmCreditCustomer(); });
    expect(result.current.creditConfirmOpen).toBe(false);
    expect(params.submitOrder).toHaveBeenCalledTimes(1);
    expect(params.onOrderCreated).toHaveBeenCalledWith(SAVED_ORDER, true);
  });

  it('congela nome cadastrado em venda a prazo e confirma delivery com taxa zero', async () => {
    const params = createParams({
      draft: { ...DRAFT, paymentMethod: 'a_prazo', customerName: 'Nome Editado' },
      deliveryFeeCents: 0,
      onGetCustomerRecordByPhone: vi.fn(async () => ({
        phoneKey: '11999990000', phone: '11999990000', name: 'Ana Oficial',
        address: EMPTY_ORDER_DRAFT.address, deliveryFeeCents: 0, deliveryNotes: '',
        ownerId: 'u1', createdAt: '', updatedAt: '',
      })),
    });
    const { result } = renderHook(() => useNewOrderSubmit(params));

    await act(async () => { await result.current.handleSubmit(); });
    expect(params.updateField).toHaveBeenCalledWith('customerName', 'Ana Oficial');
    expect(result.current.zeroFeeConfirmOpen).toBe(true);

    await act(async () => { result.current.handleConfirmZeroFee(); });
    expect(params.submitOrder).toHaveBeenCalledWith({ customerNameOverride: 'Ana Oficial' });
  });

  it('responde a Ctrl+Enter e cancela edição de pedido reaberto', async () => {
    const editingTab: OrderDraftTab = {
      ...TAB,
      editingOrder: { id: 'ord-1', orderNumber: '1900-01', operationDate: '2026-12-26', ownerId: 'u1', createdAt: '' },
    };
    const params = createParams({ activeTab: editingTab });
    const { result } = renderHook(() => useNewOrderSubmit(params));

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    });
    expect(params.submitOrder).toHaveBeenCalledTimes(1);

    act(() => { result.current.handleCancelEdit(); });
    expect(params.closeTab).toHaveBeenCalledWith('tab-1');
    expect(params.onSuccessMessage).toHaveBeenCalledWith('Edição do pedido #1900-01 cancelada.');
  });

  it('mostra erro específico de permissão quando falha a consulta de cliente a prazo', async () => {
    const params = createParams({
      draft: { ...DRAFT, paymentMethod: 'a_prazo' },
      onGetCustomerRecordByPhone: vi.fn(async () => {
        throw new Error(JSON.stringify({ error: 'permission-denied' }));
      }),
    });
    const { result } = renderHook(() => useNewOrderSubmit(params));
    await act(async () => { await result.current.handleSubmit(); });
    expect(params.setError).toHaveBeenCalledWith(expect.stringContaining('Sem permissão'));
  });

  it('bloqueia criação de novo pedido (clique e Ctrl+Enter) quando o turno está fechado', async () => {
    const params = createParams({ isShiftOpen: false });
    const { result } = renderHook(() => useNewOrderSubmit(params));

    await act(async () => { await result.current.handleSubmit(); });
    expect(params.setError).toHaveBeenCalledWith('Serviço fechado. Aguarde o administrador abrir o turno do dia.');
    expect(params.submitOrder).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    });
    expect(params.submitOrder).not.toHaveBeenCalled();
  });

  it('repassa activeOperationDate ao enviar novo pedido com turno aberto', async () => {
    const params = createParams({ isShiftOpen: true, activeOperationDate: '2026-12-31' });
    const { result } = renderHook(() => useNewOrderSubmit(params));

    await act(async () => { await result.current.handleSubmit(); });
    expect(params.submitOrder).toHaveBeenCalledWith({ operationDate: '2026-12-31' });
  });
});
