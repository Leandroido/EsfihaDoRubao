import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, Copy, Route, X } from 'lucide-react';
import { copyTextToClipboard } from '@/src/utils/clipboard';
import type { DeliveryRoutePlan } from '@/src/utils/deliveryRouteUrl';

interface MotoboyRouteModalProps {
  open: boolean;
  motoboyName: string;
  plan: DeliveryRoutePlan | null;
  onMoveStop: (fromIndex: number, toIndex: number) => void;
  onClose: () => void;
}

/**
 * Modal de resumo da rota de entregas do motoboy com reordenação manual das paradas (↑/↓)
 * e cópia formatada com link multi-paradas do Google Maps para WhatsApp.
 */
export function MotoboyRouteModal({ open, motoboyName, plan, onMoveStop, onClose }: MotoboyRouteModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [open, motoboyName, plan?.whatsappText]);

  if (!open || !plan || plan.stops.length === 0) return null;

  const count = plan.stops.length;

  const handleCopy = async () => {
    if (!plan.whatsappText) return;
    if (await copyTextToClipboard(plan.whatsappText)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Rota de ${motoboyName}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#F0EEE8] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Route className="h-5 w-5 shrink-0 text-[#B73116]" />
              <h2 className="truncate text-base font-bold text-[#1E1916]">Rota de {motoboyName}</h2>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#5C534E]">
              {count} {count === 1 ? 'entrega em rota' : 'entregas em rota'} · ~{plan.estimatedRouteMinutes} min estimados
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#FAF9F6] hover:text-[#1E1916]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {plan.hasOppositeRegions && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>Atenção: há entregas em regiões opostas na mesma saída.</span>
            </div>
          )}

          <ol className="space-y-2.5">
            {plan.stops.map((stop, idx) => {
              const customer = stop.order.customerName.trim() || 'Cliente';
              const complement = stop.order.address.complement.trim();
              const addressText = complement ? `${stop.formattedAddress} (${complement})` : stop.formattedAddress;
              const notesText = stop.order.notes.trim();

              return (
                <li key={stop.order.id} className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1E1916]">
                        {idx + 1}. #{stop.order.orderNumber} - {customer}
                        {stop.region && (
                          <span className="ml-1.5 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#5C534E]">
                            {stop.region}
                          </span>
                        )}
                        <span className="ml-1.5 text-xs font-medium text-[#5C534E]">({stop.estimatedMinutes} min)</span>
                      </p>
                      <p className="mt-1 text-xs text-[#44403C]">{addressText}</p>
                      {notesText && <p className="mt-1 text-xs text-[#5C534E]">Obs: {notesText}</p>}
                      {stop.paymentSummary && (
                        <p className="mt-1 text-xs font-semibold text-[#1E1916]">Pagamento: {stop.paymentSummary}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveStop(idx, idx - 1)}
                        aria-label={`Mover pedido #${stop.order.orderNumber} para cima`}
                        title="Subir parada"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#1E1916] hover:border-[#B73116] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === count - 1}
                        onClick={() => onMoveStop(idx, idx + 1)}
                        aria-label={`Mover pedido #${stop.order.orderNumber} para baixo`}
                        title="Descer parada"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#1E1916] hover:border-[#B73116] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F0EEE8] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[#E6E2DC] bg-white px-4 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]"
          >
            Fechar
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#962610]"
          >
            {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
            <span>{copied ? 'Copiado!' : 'Copiar rota para WhatsApp'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
