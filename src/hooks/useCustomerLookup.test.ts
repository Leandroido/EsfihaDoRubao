import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import { EMPTY_ORDER_DRAFT } from '@/src/utils/orderDraftHelpers';
import { useCustomerLookup } from './useCustomerLookup';

const REGISTERED_CUSTOMER: CustomerRecord = {
  phoneKey: '12991234567',
  phone: '(12) 99123-4567',
  name: 'Maria Cadastrada',
  address: { street: 'Rua das Flores', number: '10', neighborhood: 'Centro', complement: '' },
  deliveryFeeCents: 600,
  deliveryNotes: 'Portão azul',
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
};

describe('useCustomerLookup', () => {
  it('preenche automaticamente quando rascunho está vazio e permite aceitar sugestão manual', async () => {
    const onUpdateField = vi.fn();
    const onApplyCustomerOrder = vi.fn();
    const match: CustomerLookupResult = {
      customerPhone: '12991234567',
      customerName: 'João',
      address: { street: 'Av. Brasil', number: '5', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
      deliveryNotes: '',
      source: 'order',
    };
    const lookupMock = vi.fn(async () => match);

    const { result, rerender } = renderHook(
      ({ draft }) => useCustomerLookup({ draft, onUpdateField, onLookupCustomerByPhone: lookupMock, onApplyCustomerOrder }),
      { initialProps: { draft: { ...EMPTY_ORDER_DRAFT } } },
    );

    act(() => { result.current.handlePhoneChange('12991234567'); });
    expect(onUpdateField).toHaveBeenCalledWith('customerPhone', '12991234567');
    await waitFor(() => expect(onApplyCustomerOrder).toHaveBeenCalledWith(match), { timeout: 1500 });
    expect(result.current.autoFilledNotice).toMatch(/João/);

    rerender({ draft: { ...EMPTY_ORDER_DRAFT, customerName: 'Nome Atual', customerPhone: '12988887777' } });
    act(() => { result.current.handlePhoneChange('12988887777'); });
    await waitFor(() => expect(result.current.customerMatch).toEqual(match), { timeout: 1500 });

    act(() => { result.current.acceptCustomerMatch(); });
    expect(onApplyCustomerOrder).toHaveBeenCalledTimes(2);
    expect(result.current.customerMatch).toBeNull();
  });

  it('trava nome e verifica cadastro em pagamento a prazo', async () => {
    const onUpdateField = vi.fn();
    const onApplyCustomerOrder = vi.fn();
    const getRecordMock = vi.fn(async () => REGISTERED_CUSTOMER);

    const { result, rerender } = renderHook(
      ({ draft }) => useCustomerLookup({
        draft,
        onUpdateField,
        onGetCustomerRecordByPhone: getRecordMock,
        onApplyCustomerOrder,
      }),
      {
        initialProps: {
          draft: { ...EMPTY_ORDER_DRAFT, customerPhone: '12991234567', customerName: 'Outro Nome', paymentMethod: 'a_prazo' as const },
        },
      },
    );

    await waitFor(() => expect(result.current.isCreditNameLocked).toBe(true), { timeout: 1500 });
    expect(result.current.creditLookupState).toBe('found');
    expect(onUpdateField).toHaveBeenCalledWith('customerName', 'Maria Cadastrada');
    expect(onApplyCustomerOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customerName: 'Maria Cadastrada', source: 'customer' }),
    );

    getRecordMock.mockResolvedValueOnce(null as unknown as CustomerRecord);
    rerender({
      draft: { ...EMPTY_ORDER_DRAFT, customerPhone: '12977776666', customerName: 'Novo', paymentMethod: 'a_prazo' as const },
    });
    await waitFor(() => expect(result.current.creditLookupState).toBe('not_found'), { timeout: 1500 });
    expect(result.current.isCreditNameLocked).toBe(false);
  });
});
