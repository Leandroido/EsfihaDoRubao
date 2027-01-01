import { Bike, X } from 'lucide-react';
import type { Order } from '@/src/types/order';
import type { DailyStaffEntry } from '@/src/types/staff';

interface SelectMotoboyModalProps {
  order: Order | null;
  options: DailyStaffEntry[];
  mode?: 'dispatch' | 'assign';
  onConfirm: (motoboy: DailyStaffEntry | null) => void;
  onCancel: () => void;
}

/** Modal para selecionar ou trocar o motoboy do dia ao despachar ou vincular manualmente um pedido na fila. */
export function SelectMotoboyModal({
  order, options, mode = 'dispatch', onConfirm, onCancel,
}: SelectMotoboyModalProps) {
  if (!order) return null;

  const isAssign = mode === 'assign';
  const unlinkLabel = isAssign ? (order.motoboyName ? 'Remover vínculo' : 'Sem motoboy') : 'Despachar sem motoboy';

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
          {options.length === 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              Nenhum motoboy ativo na escala do turno. Você pode despachar sem motoboy ou cancelar para ajustar a equipe do dia.
            </p>
          ) : (
            <p className="rounded-xl border border-[#E6E2DC] bg-white px-3.5 py-2.5 text-xs text-[#5C534E]">
              Escolha o motoboy para vincular a este pedido. A escala da equipe do dia não é alterada automaticamente.
            </p>
          )}

          <ul className="space-y-2">
            {options.map((motoboy) => {
              const isCurrent = Boolean(order.motoboyExpenseTypeId && order.motoboyExpenseTypeId === motoboy.staffMemberId);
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
                      {motoboy.staffName}
                      {isCurrent && <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">Atual</span>}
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
