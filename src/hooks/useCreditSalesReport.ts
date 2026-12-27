import { useMemo, useState } from 'react';
import type { Order, SettledPaymentMethod } from '@/src/types/order';
import { groupCreditOrdersByCustomer } from '@/src/utils/creditReportMath';

/** Filtro de exibição das vendas a prazo no relatório. */
export type CreditFilter = 'abertas' | 'pagas' | 'todas';

/** Dados pendentes de confirmação para quitação individual ou em lote de vendas a prazo. */
export interface PendingSettlement {
  label: string;
  orderIds: string[];
  totalCents: number;
}

/** Gerencia agrupamento, filtros, busca e quitação de vendas "A prazo" por cliente. */
export function useCreditSalesReport(
  orders: Order[],
  onSettleOrders: (orderIds: string[], method: SettledPaymentMethod) => Promise<string | null>,
) {
  const [filter, setFilter] = useState<CreditFilter>('abertas');
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<PendingSettlement | null>(null);
  const [settleMethod, setSettleMethod] = useState<SettledPaymentMethod>('pix');
  const [settling, setSettling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const summary = useMemo(() => groupCreditOrdersByCustomer(orders), [orders]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const digits = search.replace(/\D/g, '');
    return summary.customers.filter((group) => {
      if (filter === 'abertas' && group.openOrders.length === 0) return false;
      if (filter === 'pagas' && group.paidOrders.length === 0) return false;
      if (!query) return true;
      const matchesName = group.customerName.toLowerCase().includes(query);
      const matchesPhone = digits.length > 0 && group.customerPhone.replace(/\D/g, '').includes(digits);
      return matchesName || matchesPhone;
    });
  }, [summary.customers, filter, search]);

  const handleConfirmSettle = async () => {
    if (!pending) return;
    setSettling(true);
    setActionError(null);
    const err = await onSettleOrders(pending.orderIds, settleMethod);
    setSettling(false);
    if (err) {
      setActionError(err);
      return;
    }
    setPending(null);
  };

  return {
    filter, setFilter, search, setSearch,
    pending, setPending, settleMethod, setSettleMethod,
    settling, actionError, summary, filteredCustomers, handleConfirmSettle,
  };
}
