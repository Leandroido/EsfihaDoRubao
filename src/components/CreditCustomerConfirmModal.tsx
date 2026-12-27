import { UserPlus } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';

interface CreditCustomerConfirmModalProps {
  open: boolean;
  customerName: string;
  customerPhone: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Confirmação antes de lançar um pedido a prazo para um telefone ainda não cadastrado. */
export function CreditCustomerConfirmModal({
  open,
  customerName,
  customerPhone,
  onCancel,
  onConfirm,
}: CreditCustomerConfirmModalProps) {
  const cancelRef = useAutoFocus<HTMLButtonElement>(open);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credit-customer-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <UserPlus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="credit-customer-modal-title" className="text-base font-bold text-[#1E1916]">
              Nova pessoa para pagamento a prazo?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5C534E]">
              O telefone <strong className="font-mono text-[#1E1916]">{customerPhone}</strong> ainda não
              está cadastrado no sistema.
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5C534E]">
              Deseja cadastrar <strong className="text-[#1E1916]">{customerName}</strong> como uma nova
              pessoa para pagamentos a prazo? Confira o número para evitar lançamento errado.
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
            Não, revisar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] px-4 text-sm font-bold text-white hover:bg-[#962610]"
          >
            Sim, cadastrar
          </button>
        </div>
      </div>
    </div>
  );
}
