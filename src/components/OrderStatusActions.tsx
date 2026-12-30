import { useState } from 'react';
import type { OrderStatus } from '@/src/types/order';

type ConfirmKind = 'delivery' | 'cancel' | 'undo';

interface ConfirmDialogConfig {
  ariaLabel?: string;
  title: string;
  message: string;
  confirmLabel: string;
  confirmClass: string;
  nextStatus: OrderStatus;
}

const CONFIRM_DIALOGS: Record<ConfirmKind, ConfirmDialogConfig> = {
  delivery: {
    title: 'Pedido ainda não saiu para entrega',
    message:
      'Este pedido é para entrega e ainda não passou por "Saiu para entrega". Aplique "Saiu para entrega" antes de concluir.',
    confirmLabel: 'Marcar Saiu para Entrega',
    confirmClass: 'bg-sky-600 hover:bg-sky-700',
    nextStatus: 'saiu_para_entrega',
  },
  cancel: {
    ariaLabel: 'Confirmar cancelamento do pedido',
    title: 'Cancelar este pedido?',
    message: 'O pedido será marcado como cancelado e qualquer motoboy vinculado será removido.',
    confirmLabel: 'Confirmar cancelamento',
    confirmClass: 'bg-red-600 hover:bg-red-700',
    nextStatus: 'cancelado',
  },
  undo: {
    ariaLabel: 'Confirmar desfazer saiu para entrega',
    title: 'Desfazer saiu para entrega?',
    message: 'O pedido voltará para Em preparo e qualquer motoboy vinculado será removido.',
    confirmLabel: 'Confirmar desfazer',
    confirmClass: 'bg-amber-600 hover:bg-amber-700',
    nextStatus: 'em_preparo',
  },
};

interface OrderStatusActionsProps {
  orderId: string;
  status: OrderStatus;
  isPickup: boolean;
  onChangeStatus: (orderId: string, nextStatus: OrderStatus) => void;
}

const BASE_BTN = 'min-h-[40px] flex-1 rounded-xl px-3 text-xs font-semibold transition-colors';

/**
 * Botões de transição rápida de status para pedidos ativos na fila diária,
 * incluindo baixa de cozinha ("Pedido pronto"), proteção de saída e confirmação de cancelamento/desfazer.
 */
export function OrderStatusActions({ orderId, status, isPickup, onChangeStatus }: OrderStatusActionsProps) {
  const [confirmKind, setConfirmKind] = useState<ConfirmKind | null>(null);
  if (status === 'concluido' || status === 'cancelado') return null;

  const activeDialog = confirmKind ? CONFIRM_DIALOGS[confirmKind] : null;
  const handleCompleteClick = () => {
    if (!isPickup && (status === 'em_preparo' || status === 'pronto')) {
      setConfirmKind('delivery');
      return;
    }
    onChangeStatus(orderId, 'concluido');
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {status === 'em_preparo' && (
          <button type="button" onClick={() => onChangeStatus(orderId, 'pronto')} className={`${BASE_BTN} bg-teal-600 text-white hover:bg-teal-700`}>
            Pedido pronto
          </button>
        )}
        {!isPickup && (status === 'em_preparo' || status === 'pronto') && (
          <button type="button" onClick={() => onChangeStatus(orderId, 'saiu_para_entrega')} className={`${BASE_BTN} bg-sky-600 text-white hover:bg-sky-700`}>
            Saiu para entrega
          </button>
        )}
        {status === 'pronto' && (
          <button type="button" onClick={() => onChangeStatus(orderId, 'em_preparo')} className={`${BASE_BTN} border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100`}>
            Desfazer pronto
          </button>
        )}
        {!isPickup && status === 'saiu_para_entrega' && (
          <button type="button" onClick={() => setConfirmKind('undo')} className={`${BASE_BTN} border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100`}>
            Desfazer saída
          </button>
        )}
        <button type="button" onClick={handleCompleteClick} className={`${BASE_BTN} bg-emerald-600 text-white hover:bg-emerald-700`}>
          Concluir
        </button>
        <button type="button" onClick={() => setConfirmKind('cancel')} className={`${BASE_BTN} bg-red-600 text-white hover:bg-red-700`}>
          Cancelar
        </button>
      </div>

      {activeDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={activeDialog.ariaLabel}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#1E1916]">{activeDialog.title}</h3>
            <p className="mt-2 text-xs text-[#5C534E]">{activeDialog.message}</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setConfirmKind(null)} className="min-h-[38px] rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]">
                Voltar
              </button>
              <button
                type="button"
                onClick={() => { const next = activeDialog.nextStatus; setConfirmKind(null); onChangeStatus(orderId, next); }}
                className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold text-white transition-colors ${activeDialog.confirmClass}`}
              >
                {activeDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
