import { AlertTriangle, Power, X } from 'lucide-react';
import { formatDateBr } from '@/src/utils/date';

interface CloseShiftConfirmModalProps {
  open: boolean;
  operationDate: string;
  openOrdersCount: number;
  closing: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Modal de confirmação para encerrar o turno operacional, alertando se houver pedidos em aberto. */
export function CloseShiftConfirmModal({
  open,
  operationDate,
  openOrdersCount,
  closing,
  error,
  onCancel,
  onConfirm,
}: CloseShiftConfirmModalProps) {
  if (!open) return null;

  const hasOpenOrders = openOrdersCount > 0;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar encerramento de serviço"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#F0EEE8] px-5 py-4">
          <div className="flex items-center gap-2">
            <Power className="h-4 w-4 text-[#B73116]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#1E1916]">Encerrar Serviço</h2>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            disabled={closing}
            onClick={onCancel}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 px-5 py-4">
          <p className="text-sm text-[#44403C]">
            Deseja encerrar o turno de <strong>{formatDateBr(operationDate)}</strong>? Enquanto fechado, novos pedidos ficarão bloqueados até a abertura de um novo turno.
          </p>

          {hasOpenOrders && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                Atenção: ainda {openOrdersCount === 1 ? 'existe' : 'existem'}{' '}
                <strong>
                  {openOrdersCount} {openOrdersCount === 1 ? 'pedido em aberto' : 'pedidos em aberto'}
                </strong>{' '}
                (em preparo, pronto ou saiu para entrega) neste turno.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={closing}
              onClick={onCancel}
              className="min-h-[42px] rounded-xl border border-[#E6E2DC] bg-white px-4 text-xs font-semibold text-[#44403C] hover:bg-[#F5F5F4] disabled:opacity-50"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={closing}
              onClick={onConfirm}
              className="min-h-[42px] rounded-xl bg-[#B73116] px-4 text-xs font-bold text-white hover:bg-[#962610] disabled:opacity-60"
            >
              {closing ? 'Encerrando...' : 'Confirmar encerramento'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
