import { useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { resetOperationalDay } from '@/src/services/orderResetService';
import { getLocalDateIso } from '@/src/utils/date';

interface ResetDayCardProps {
  operationDate?: string;
}

/** Painel exclusivo de administradores para zerar a numeração e limpar pedidos/equipe de teste do dia operacional. */
export function ResetDayCard({ operationDate }: ResetDayCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const targetDate = operationDate ?? getLocalDateIso();

  const handleConfirmReset = async () => {
    setResetting(true);
    setFeedback(null);
    try {
      await resetOperationalDay(targetDate);
      setConfirmOpen(false);
      setFeedback({ type: 'ok', text: 'Dia zerado. O próximo pedido será #1.' });
    } catch {
      setConfirmOpen(false);
      setFeedback({ type: 'err', text: 'Não foi possível zerar o dia operacional. Tente novamente.' });
    } finally {
      setResetting(false);
    }
  };

  return (
    <section className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#F3C5BA] bg-white p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <RotateCcw className="h-5 w-5 shrink-0 text-[#B73116]" />
        <h2 className="text-base font-bold text-[#1E1916]">Zerar Dia Operacional (Testes)</h2>
      </div>
      <p className="mt-1 text-xs text-[#5C534E]">
        Remove todos os pedidos e registros de equipe lançados hoje (<span className="font-mono font-semibold">{targetDate}</span>) e reinicia a numeração para o pedido #1.
      </p>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => { setFeedback(null); setConfirmOpen(true); }}
          disabled={resetting}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B73116] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#962610] disabled:opacity-60"
        >
          <RotateCcw className="h-4 w-4" />
          Zerar numeração e testes de hoje
        </button>
      </div>

      {feedback && (
        <p role={feedback.type === 'ok' ? 'status' : 'alert'} className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ${feedback.type === 'ok' ? 'bg-emerald-50 text-emerald-900' : 'bg-[#FDF2EE] text-[#962610]'}`}>
          {feedback.text}
        </p>
      )}

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar zerar numeração e testes de hoje"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center gap-2 text-[#B73116]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-[#1E1916]">Zerar dia operacional?</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#5C534E]">
              Esta ação excluirá permanentemente todos os <strong>pedidos</strong> e <strong>escalas de equipe</strong> lançados em{' '}
              <span className="font-mono font-semibold">{targetDate}</span>, zerando a numeração para o próximo pedido ser <strong>#1</strong>.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmOpen(false)}
                className="min-h-[40px] rounded-xl border border-[#E6E2DC] bg-white px-3.5 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6] disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
                className="min-h-[40px] rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#962610] disabled:opacity-60"
              >
                {resetting ? 'Zerando...' : 'Confirmar e zerar hoje'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
