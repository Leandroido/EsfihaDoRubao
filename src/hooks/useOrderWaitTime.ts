import { useEffect, useState } from 'react';
import type { OrderStatus } from '@/src/types/order';
import { getOrderWaitTimeInfo, type OrderWaitTimeInfo } from '@/src/utils/orderTime';

/**
 * Hook para obter e atualizar periodicamente (a cada 30s) o tempo de espera decorrido do pedido.
 */
export function useOrderWaitTime(
  createdAt: string,
  status: OrderStatus,
  updatedAt?: string,
): OrderWaitTimeInfo | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status === 'concluido' || status === 'cancelado') return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [status]);

  return getOrderWaitTimeInfo(createdAt, status, updatedAt, now);
}
