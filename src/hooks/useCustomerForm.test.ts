import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CustomerRecord } from '@/src/types/customer';
import { useCustomerForm } from './useCustomerForm';

const EDITING_CUSTOMER: CustomerRecord = {
  phoneKey: '12999998888',
  phone: '(12) 99999-8888',
  name: 'Maria Silva',
  address: {
    street: 'Rua A',
    number: '10',
    neighborhood: 'Centro',
    complement: 'Casa 2',
    cep: '12200-000',
    city: 'Caraguatatuba',
    state: 'SP',
  },
  deliveryFeeCents: 750,
  deliveryNotes: 'Portão azul',
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
};

describe('useCustomerForm', () => {
  it('valida telefone, nome e taxa antes de chamar onSave', async () => {
    const onSave = vi.fn(async () => null);
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useCustomerForm({ open: true, editingCustomer: null, onSave, onClose }),
    );

    act(() => result.current.updateField('phone', '123'));
    await act(async () => result.current.handleSubmit());
    expect(result.current.error).toMatch(/8 a 15 dígitos/i);

    act(() => result.current.updateField('phone', '12999991111'));
    await act(async () => result.current.handleSubmit());
    expect(result.current.error).toMatch(/nome do cliente/i);

    act(() => {
      result.current.updateField('name', 'Carlos');
      result.current.updateField('feeText', 'abc');
    });
    await act(async () => result.current.handleSubmit());
    expect(result.current.error).toMatch(/taxa de entrega válida/i);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('envia dados sanitizados, preserva cep/cidade/estado na edição e exibe erro retornado por onSave', async () => {
    const onSave = vi.fn<(...args: unknown[]) => Promise<string | null>>(async () => 'Falha ao gravar');
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useCustomerForm({ open: true, editingCustomer: EDITING_CUSTOMER, onSave, onClose }),
    );

    expect(result.current.fields.feeText).toBe('7,50');
    act(() => result.current.updateField('name', '  Maria S.  '));

    await act(async () => result.current.handleSubmit());
    expect(result.current.error).toBe('Falha ao gravar');
    expect(onClose).not.toHaveBeenCalled();

    onSave.mockResolvedValueOnce(null);
    await act(async () => result.current.handleSubmit());
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: 'Maria S.',
        deliveryFeeCents: 750,
        address: expect.objectContaining({ cep: '12200-000', city: 'Caraguatatuba', state: 'SP' }),
      }),
      '12999998888',
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
