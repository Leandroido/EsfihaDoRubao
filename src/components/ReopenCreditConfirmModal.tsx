import { X } from 'lucide-react';
import type { Order } from '@/src/types/order';

interface ReopenCreditConfirmModalProps {
  order: Order | null;
  reopening: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmação explícita antes de reabrir um pedido a prazo já quitado. */
export function ReopenCreditConfirmModal({ order, reopening, onConfirm, onCancel }: ReopenCreditConfirmModalProps) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Reabrir pedido #${order.orderNumber}`}>
      <div className="w-full max-w-md rounded-2xl border border-[#E6E2DC] bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-bold text-[#1E1916]">Reabrir pedido a prazo já quitado?</h2>
          <button type="button" onClick={onCancel} aria-label="Fechar" className="rounded-lg p-1 text-[#5C534E] hover:bg-[#FAF9F6]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-[#5C534E]">
          O pedido <span className="font-mono font-semibold text-[#1E1916]">#{order.orderNumber}</span> ({order.customerName || 'cliente'}) já foi marcado como pago. Ao salvar alterações na edição, a baixa será estornada e o pedido voltará para <strong className="text-[#1E1916]">Em aberto</strong>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={reopening} className="min-h-[42px] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-4 text-xs font-semibold text-[#5C534E] hover:text-[#1E1916]">
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} disabled={reopening} className="min-h-[42px] rounded-xl bg-[#B73116] px-4 text-xs font-bold text-white hover:bg-[#962610] disabled:opacity-60">
            {reopening ? 'Reabrindo...' : 'Reabrir e editar'}
          </button>
        </div>
      </div>
    </div>
  );
}
