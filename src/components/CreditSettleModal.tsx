import { X } from 'lucide-react';
import type { PendingSettlement } from '@/src/hooks/useCreditSalesReport';
import type { SettledPaymentMethod } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';

const SETTLE_METHODS: SettledPaymentMethod[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito'];

interface CreditSettleModalProps {
  pending: PendingSettlement | null;
  settleMethod: SettledPaymentMethod;
  settling: boolean;
  onSelectMethod: (method: SettledPaymentMethod) => void;
  onClose: () => void;
  onConfirm: () => void;
}

/** Modal de confirmação de baixa de vendas a prazo com seleção da forma de pagamento recebida. */
export function CreditSettleModal({
  pending,
  settleMethod,
  settling,
  onSelectMethod,
  onClose,
  onConfirm,
}: CreditSettleModalProps) {
  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar baixa de venda a prazo"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-bold text-[#1E1916]">Dar baixa</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-[#5C534E]">
          Confirmar recebimento de <strong className="font-mono text-[#1E1916]">{formatCents(pending.totalCents)}</strong> referente a {pending.label}?
        </p>

        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-[#5C534E]">Forma de pagamento recebida</p>
          <div className="grid grid-cols-2 gap-2">
            {SETTLE_METHODS.map((method) => {
              const active = settleMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectMethod(method)}
                  className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    active ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-[#E6E2DC] bg-white text-[#44403C] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {PAYMENT_METHOD_LABELS[method]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            disabled={settling}
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4] disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={settling}
            onClick={onConfirm}
            className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {settling ? 'Salvando...' : 'Confirmar baixa'}
          </button>
        </div>
      </div>
    </div>
  );
}
