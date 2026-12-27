import type { OrderStatus } from '@/src/types/order';

interface OrderStatusActionsProps {
  orderId: string;
  status: OrderStatus;
  isPickup: boolean;
  onChangeStatus: (orderId: string, nextStatus: OrderStatus) => void;
}

/**
 * Botões de transição rápida de status para pedidos ativos na fila diária.
 */
export function OrderStatusActions({
  orderId,
  status,
  isPickup,
  onChangeStatus,
}: OrderStatusActionsProps) {
  const isTerminal = status === 'concluido' || status === 'cancelado';
  if (isTerminal) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {!isPickup && status === 'em_preparo' && (
        <button
          type="button"
          onClick={() => onChangeStatus(orderId, 'saiu_para_entrega')}
          className="min-h-[40px] flex-1 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
        >
          Saiu para entrega
        </button>
      )}
      <button
        type="button"
        onClick={() => onChangeStatus(orderId, 'concluido')}
        className="min-h-[40px] flex-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
      >
        Concluir
      </button>
      <button
        type="button"
        onClick={() => onChangeStatus(orderId, 'cancelado')}
        className="min-h-[40px] flex-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700"
      >
        Cancelar
      </button>
    </div>
  );
}
