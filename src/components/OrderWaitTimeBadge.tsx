import { Clock } from 'lucide-react';
import { useOrderWaitTime } from '@/src/hooks/useOrderWaitTime';
import type { OrderStatus } from '@/src/types/order';
import type { OrderWaitTimeInfo, WaitTimeUrgency } from '@/src/utils/orderTime';

interface OrderWaitTimeBadgeProps {
  waitTime?: OrderWaitTimeInfo | null;
  createdAt?: string;
  status?: OrderStatus;
  updatedAt?: string;
  estimatedTotalMinutes?: number;
  className?: string;
}

const URGENCY_CLASSES: Record<WaitTimeUrgency, string> = {
  green: 'border-2 border-emerald-500 bg-emerald-500 text-white',
  yellow: 'border-2 border-amber-500 bg-amber-500 text-white',
  red: 'border-2 border-red-500 bg-red-500 text-white font-extrabold',
  completed: 'border border-stone-300 bg-stone-200 text-stone-700',
};

const URGENCY_DESCRIPTIONS: Record<WaitTimeUrgency, string> = {
  green: 'dentro do prazo',
  yellow: 'mais de 30 min',
  red: 'mais de 1h',
  completed: 'concluído',
};

function formatCompactElapsed(minutes: number): string {
  const safe = Math.max(0, Math.trunc(minutes));
  if (safe < 1) return '<1m';
  if (safe < 60) return `${safe}m`;
  const hours = Math.trunc(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hours}h` : `${hours}h${rem}m`;
}

/** Mostrador de tempo de espera com visual ampliado no topo direito do card e comparação opcional com a previsão. */
export function OrderWaitTimeBadge({
  waitTime,
  createdAt = '',
  status = 'em_preparo',
  updatedAt,
  estimatedTotalMinutes,
  className = '',
}: OrderWaitTimeBadgeProps) {
  const fallback = useOrderWaitTime(createdAt, status, updatedAt);
  const info = waitTime !== undefined ? waitTime : fallback;
  if (!info) return null;

  const hasEta = typeof estimatedTotalMinutes === 'number' && Number.isFinite(estimatedTotalMinutes) && estimatedTotalMinutes > 0;
  const etaRounded = hasEta ? Math.round(estimatedTotalMinutes) : null;
  const colorStyle = URGENCY_CLASSES[info.urgency];
  const description = URGENCY_DESCRIPTIONS[info.urgency];
  const labelText = etaRounded ? `${formatCompactElapsed(info.elapsedMinutes)} / ~${etaRounded}m` : info.formattedText;
  const title = `Tempo de espera: ${info.formattedText} (${description})${etaRounded ? ` · previsão ~${etaRounded} min` : ''}`;

  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-flex min-h-[40px] items-center gap-1.5 border px-2.5 py-1 text-xs font-bold font-mono tabular-nums sm:px-3 sm:text-sm ${colorStyle} ${className}`}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{labelText}</span>
    </span>
  );
}
