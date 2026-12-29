import { AlertTriangle } from 'lucide-react';

interface OrdersQueueNoticesProps {
  error: string | null;
  notice: string | null;
  noticeTone: 'info' | 'warning';
  showNoMotoboyWarning: boolean;
  isAdmin: boolean;
  onOpenExpenses: () => void;
}

/** Avisos operacionais da fila: erros, retorno de despacho e alerta de dia sem motoboys cadastrados. */
export function OrdersQueueNotices({
  error, notice, noticeTone, showNoMotoboyWarning, isAdmin, onOpenExpenses,
}: OrdersQueueNoticesProps) {
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>
      )}
      {notice && (
        <p
          role={noticeTone === 'warning' ? 'alert' : 'status'}
          className={`mt-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${noticeTone === 'warning' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}
        >
          {notice}
        </p>
      )}
      {showNoMotoboyWarning && (
        <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            {isAdmin
              ? 'Nenhum motoboy lançado para este dia. Insira o motoboy em Abrir o Serviço antes de despachar entregas.'
              : 'Nenhum motoboy lançado para este dia. Peça ao administrador para inserir o motoboy.'}
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenExpenses}
              className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Lançar motoboys
            </button>
          )}
        </div>
      )}
    </>
  );
}
