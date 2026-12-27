import { useCallback, useEffect, useState } from 'react';
import {
  deleteCustomerRecord,
  listCustomers,
  saveCustomerRecord,
} from '@/src/services/customerService';
import type { CustomerFormInput, CustomerRecord } from '@/src/types/customer';

/** Gerencia listagem, criação, edição e exclusão de clientes na área de Cadastros. */
export function useCustomers(ownerId: string | undefined) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listCustomers();
      setCustomers(items);
    } catch {
      setError('Não foi possível carregar os clientes cadastrados.');
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveCustomer = async (
    input: CustomerFormInput,
    editingPhoneKey?: string,
  ): Promise<string | null> => {
    if (!ownerId) return 'Você precisa estar autenticado para salvar clientes.';
    setError(null);
    try {
      await saveCustomerRecord(ownerId, input, editingPhoneKey);
      await refresh();
      return null;
    } catch (err) {
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Não foi possível salvar o cliente.';
    }
  };

  const removeCustomer = async (phoneKey: string): Promise<void> => {
    setError(null);
    try {
      await deleteCustomerRecord(phoneKey);
      await refresh();
    } catch {
      setError('Não foi possível excluir o cliente.');
    }
  };

  return {
    customers,
    loading,
    error,
    refresh,
    saveCustomer,
    removeCustomer,
  };
}
