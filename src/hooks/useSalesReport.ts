import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchOrdersByDateRange } from '@/src/services/orderReportService';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import { getLocalDateIso } from '@/src/utils/date';
import { buildSalesPeriodReport } from '@/src/utils/reportMath';

/**
 * Gerencia filtro por período e consolidação dos relatórios de vendas, lucro e itens vendidos.
 */
export function useSalesReport(ownerId: string | undefined, products: readonly Product[]) {
  const todayIso = useMemo(() => getLocalDateIso(), []);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [appliedRange, setAppliedRange] = useState({ start: todayIso, end: todayIso });
  const [orders, setOrders] = useState<Order[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateReport = useCallback(async (nextStart?: string, nextEnd?: string) => {
    const start = nextStart ?? startDate;
    const end = nextEnd ?? endDate;
    if (nextStart !== undefined) setStartDate(nextStart);
    if (nextEnd !== undefined) setEndDate(nextEnd);
    if (!ownerId) return;
    if (!start || !end || start > end) {
      setError('A data inicial não pode ser maior que a data final.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await fetchOrdersByDateRange(start, end);
      setOrders(result.orders);
      setTruncated(result.truncated);
      setAppliedRange({ start, end });
    } catch {
      setError('Não foi possível gerar o relatório do período.');
    } finally {
      setLoading(false);
    }
  }, [ownerId, startDate, endDate]);

  useEffect(() => {
    if (!ownerId) {
      setOrders([]);
      return;
    }
    void generateReport(todayIso, todayIso);
    // Carrega o resumo inicial do dia apenas quando ownerId é inicializado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, todayIso]);

  const report = useMemo(
    () => buildSalesPeriodReport(orders, products, appliedRange.start, appliedRange.end),
    [orders, products, appliedRange.start, appliedRange.end],
  );

  return {
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    loading,
    error,
    truncated,
    orders,
    report,
    appliedRange,
    generateReport,
  };
}
