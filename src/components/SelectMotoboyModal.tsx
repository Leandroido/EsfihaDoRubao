import { Bike, X } from 'lucide-react';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';

interface SelectMotoboyModalProps {
  order: Order | null;
  options: DailyExpense[];
  mode?: 'dispatch' | 'assign';
  onConfirm: (motoboy: DailyExpense | null) => void;
  onCancel: () => void;
}

/** Modal para selecionar ou trocar o motoboy do dia ao despachar ou vincular manualmente um pedido na fila. */
export function SelectMotoboyModal({
  order, options, mode = 'dispatch', onConfirm, onCancel,
}: SelectMotoboyModalProps) {
  if (!order) return null;

  const alreadyApplied = (order.motoboyFeeAppliedCents ?? 0) > 0;
  const feeToAdd = alreadyApplied ? 0 : Math.max(0, order.deliveryFeeCents);
  const isAssign = mode === 'assign';
  const unlinkLabel = isAssign ? (order.motoboyName ? 'Remover vínculo' : 'Sem motoboy') : 'Sair sem vincular motoboy';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1E1916]/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="select-motoboy-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#FAF9F6] shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E2DC] bg-white px-5 py-4">
          <div className="min-w-0">
            <h2 id="select-motoboy-title" className="flex items-center gap-2 text-lg font-bold text-[#1E1916]">
              <Bike className="h-5 w-5 text-[#B73116]" />
              Selecionar motoboy
            </h2>
            <p className="mt-0.5 text-xs text-[#5C534E]">
              Pedido <span className="font-mono font-semibold text-[#1E1916]">#{order.orderNumber}</span>
              {order.customerName ? ` · ${order.customerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar seleção de motoboy"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6E2DC] text-[#5C534E] hover:bg-[#FAF9F6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-5 py-4">
          {feeToAdd > 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              {isAssign && order.status === 'em_preparo' ? (
                <>+ <span className="font-mono font-bold">{formatCents(feeToAdd)}</span> de taxa será somado ao gasto do motoboy quando o pedido sair para entrega.</>
              ) : (
                <>+ <span className="font-mono font-bold">{formatCents(feeToAdd)}</span> de taxa de entrega será somado ao gasto do motoboy selecionado.</>
              )}
            </p>
          ) : alreadyApplied ? (
            <p className="rounded-xl border border-[#E6E2DC] bg-white px-3.5 py-2.5 text-xs text-[#5C534E]">
              {isAssign
                ? 'Ao trocar o motoboy, a taxa já aplicada será transferida automaticamente nos gastos do dia.'
                : 'A taxa deste pedido já foi aplicada anteriormente e não será somada de novo.'}
            </p>
          ) : (
            <p className="rounded-xl border border-[#E6E2DC] bg-white px-3.5 py-2.5 text-xs text-[#5C534E]">
              Este pedido não possui taxa de entrega. O motoboy será apenas vinculado ao pedido.
            </p>
          )}

          <ul className="space-y-2">
            {options.map((motoboy) => {
              const isCurrent = Boolean(order.motoboyExpenseTypeId && order.motoboyExpenseTypeId === motoboy.expenseTypeId);
              return (
                <li key={motoboy.id}>
                  <button
                    type="button"
                    onClick={() => onConfirm(motoboy)}
                    className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors ${
                      isCurrent
                        ? 'border-sky-400 bg-sky-50 hover:bg-sky-100'
                        : 'border-[#E6E2DC] bg-white hover:border-[#B73116] hover:bg-[#FDF2EE]'
                    }`}
                  >
                    <span className="min-w-0 truncate text-sm font-semibold text-[#1E1916]">
                      {motoboy.expenseName}
                      {isCurrent && <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">Atual</span>}
                    </span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#5C534E] tabular-nums">
                      Acum.: {formatCents(motoboy.amountCents)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-[#E6E2DC] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl border border-[#E6E2DC] px-4 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(null)}
            className="min-h-[42px] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-4 text-xs font-semibold text-[#1E1916] hover:border-[#B73116] hover:text-[#B73116]"
          >
            {unlinkLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
