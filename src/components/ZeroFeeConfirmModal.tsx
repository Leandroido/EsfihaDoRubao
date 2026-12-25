import { AlertTriangle } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';

interface ZeroFeeConfirmModalProps {
  open: boolean;
  neighborhood?: string;
  isPendingZone?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmação antes de finalizar um pedido de entrega com taxa R$ 0,00. */
export function ZeroFeeConfirmModal({
  open,
  neighborhood = '',
  isPendingZone = false,
  onCancel,
  onConfirm,
}: ZeroFeeConfirmModalProps) {
  const cancelRef = useAutoFocus<HTMLButtonElement>(open);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zero-fee-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="zero-fee-modal-title" className="text-base font-bold text-[#1E1916]">
              Finalizar com taxa R$ 0,00?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5C534E]">
              {isPendingZone && neighborhood
                ? `O bairro ${neighborhood} foi pré-cadastrado e ainda está sem taxa definida.`
                : 'Este pedido de delivery está com taxa de entrega zerada.'}{' '}
              Deseja realmente finalizar assim?
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] bg-white px-4 text-sm font-semibold text-[#1E1916] hover:bg-[#FAF9F6]"
          >
            Não
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white hover:bg-[#962610]"
          >
            Sim, finalizar
          </button>
        </div>
      </div>
    </div>
  );
}
