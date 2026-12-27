import type { Order } from '@/src/types/order';

interface DeleteOrderConfirmModalProps {
  order: Order | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Modal de confirmação de exclusão permanente de pedido na fila do dia. */
export function DeleteOrderConfirmModal({ order, deleting, onCancel, onConfirm }: DeleteOrderConfirmModalProps) {
  if (!order) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Excluir pedido #${order.orderNumber}`}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-bold text-[#1E1916]">Excluir pedido #{order.orderNumber}?</h2>
        <p className="mt-1.5 text-sm text-[#5C534E]">
          Essa ação remove o pedido permanentemente da fila e do total do dia.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4] disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60"
          >
            {deleting ? 'Excluindo...' : 'Excluir pedido'}
          </button>
        </div>
      </div>
    </div>
  );
}
