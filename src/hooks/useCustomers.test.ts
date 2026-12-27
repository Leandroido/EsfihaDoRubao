import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { listCustomersMock, saveCustomerRecordMock, deleteCustomerRecordMock } = vi.hoisted(() => ({
  listCustomersMock: vi.fn(async () => [
    {
      phoneKey: '12991234567',
      phone: '(12) 99123-4567',
      name: 'Maria',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      deliveryNotes: '',
      ownerId: 'u1',
      createdAt: '',
      updatedAt: '',
    },
  ]),
  saveCustomerRecordMock: vi.fn(async () => undefined),
  deleteCustomerRecordMock: vi.fn(async () => undefined),
}));

vi.mock('@/src/services/customerService', () => ({
  listCustomers: listCustomersMock,
  saveCustomerRecord: saveCustomerRecordMock,
  deleteCustomerRecord: deleteCustomerRecordMock,
}));

import { useCustomers } from './useCustomers';

describe('useCustomers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carrega clientes quando autenticado e ignora sem ownerId', async () => {
    const unauth = renderHook(() => useCustomers(undefined));
    expect(listCustomersMock).not.toHaveBeenCalled();
    unauth.unmount();

    const { result } = renderHook(() => useCustomers('u1'));
    await waitFor(() => expect(result.current.customers).toHaveLength(1));
    expect(result.current.customers[0].name).toBe('Maria');
  });

  it('salva, exclui e expõe mensagem de erro quando save falha', async () => {
    const { result } = renderHook(() => useCustomers('u1'));
    await waitFor(() => expect(result.current.customers).toHaveLength(1));

    let err: string | null = null;
    await act(async () => {
      err = await result.current.saveCustomer({
        phone: '12988887777',
        name: 'João',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        deliveryNotes: '',
      });
    });
    expect(err).toBeNull();
    expect(saveCustomerRecordMock).toHaveBeenCalledTimes(1);

    saveCustomerRecordMock.mockRejectedValueOnce(new Error('Telefone duplicado'));
    await act(async () => {
      err = await result.current.saveCustomer({
        phone: '12991234567',
        name: 'Duplicado',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        deliveryNotes: '',
      });
    });
    expect(err).toBe('Telefone duplicado');

    await act(async () => {
      await result.current.removeCustomer('12991234567');
    });
    expect(deleteCustomerRecordMock).toHaveBeenCalledWith('12991234567');
  });
});
