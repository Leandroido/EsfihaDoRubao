import { useState } from 'react';
import type { OrderStatus } from '@/src/types/order';

interface OrderStatusActionsProps {
  orderId: string;
  status: OrderStatus;
  isPickup: boolean;
  onChangeStatus: (orderId: string, nextStatus: OrderStatus) => void;
}

/**
 * Botões de transição rápida de status para pedidos ativos na fila diária,
 * exigindo passagem por "Saiu para entrega" antes de concluir pedidos de delivery em preparo.
 */
export function OrderStatusActions({
  orderId,
  status,
  isPickup,
  onChangeStatus,
}: OrderStatusActionsProps) {
  const [confirmDeliveryBeforeComplete, setConfirmDeliveryBeforeComplete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const isTerminal = status === 'concluido' || status === 'cancelado';
  if (isTerminal) return null;

  const handleCompleteClick = () => {
    if (!isPickup && status === 'em_preparo') {
      setConfirmDeliveryBeforeComplete(true);
      return;
    }
    onChangeStatus(orderId, 'concluido');
  };

  return (
    <>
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
          onClick={handleCompleteClick}
          className="min-h-[40px] flex-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Concluir
        </button>
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="min-h-[40px] flex-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700"
        >
          Cancelar
        </button>
      </div>

      {confirmDeliveryBeforeComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#1E1916]">Pedido ainda em preparo</h3>
            <p className="mt-2 text-xs text-[#5C534E]">
              Este pedido é para entrega e ainda não passou por &quot;Saiu para entrega&quot;. Aplique &quot;Saiu para entrega&quot; antes de concluir.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmDeliveryBeforeComplete(false)}
                className="min-h-[38px] rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeliveryBeforeComplete(false);
                  onChangeStatus(orderId, 'saiu_para_entrega');
                }}
                className="min-h-[38px] rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Marcar Saiu para Entrega
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Confirmar cancelamento do pedido">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#1E1916]">Cancelar este pedido?</h3>
            <p className="mt-2 text-xs text-[#5C534E]">
              O pedido será marcado como cancelado e qualquer motoboy vinculado será removido.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="min-h-[38px] rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmCancel(false);
                  onChangeStatus(orderId, 'cancelado');
                }}
                className="min-h-[38px] rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirmar cancelamento
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
