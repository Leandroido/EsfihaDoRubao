import { useEffect, useMemo, useState } from 'react';
import { listCustomers } from '@/src/services/customerService';
import { fetchOrdersByDateRange } from '@/src/services/orderReportService';
import type { CustomerRecord } from '@/src/types/customer';
import type { Order } from '@/src/types/order';
import { buildCustomerCrmReport } from '@/src/utils/customerCrmReportMath';

const CRM_HISTORY_START_ISO = '2020-01-01';

/** Carrega histórico completo de pedidos e cadastro de clientes sob demanda ao abrir a aba de CRM. */
export function useCustomerCrmReport(enabled: boolean, todayIso: string) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([fetchOrdersByDateRange(CRM_HISTORY_START_ISO, todayIso), listCustomers()])
      .then(([ordersRes, customerList]) => {
        if (!active) return;
        setOrders(ordersRes.orders);
        setCustomers(customerList);
      })
      .catch(() => {
        if (!active) return;
        setOrders([]);
        setCustomers([]);
        setError('Não foi possível carregar o histórico de clientes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [enabled, todayIso]);

  const crmReport = useMemo(
    () => buildCustomerCrmReport(orders, customers, todayIso),
    [orders, customers, todayIso],
  );

  return { crmReport, loading, error };
}
