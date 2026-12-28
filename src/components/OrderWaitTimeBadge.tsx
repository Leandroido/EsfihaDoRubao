import { Clock } from 'lucide-react';
import { useOrderWaitTime } from '@/src/hooks/useOrderWaitTime';
import type { OrderStatus } from '@/src/types/order';
import type { OrderWaitTimeInfo, WaitTimeUrgency } from '@/src/utils/orderTime';

interface OrderWaitTimeBadgeProps {
  waitTime?: OrderWaitTimeInfo | null;
  createdAt?: string;
  status?: OrderStatus;
  updatedAt?: string;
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

/** Mostrador de tempo de espera com visual ampliado no topo direito do card. */
export function OrderWaitTimeBadge({
  waitTime,
  createdAt = '',
  status = 'em_preparo',
  updatedAt,
  className = '',
}: OrderWaitTimeBadgeProps) {
  const fallback = useOrderWaitTime(createdAt, status, updatedAt);
  const info = waitTime !== undefined ? waitTime : fallback;
  if (!info) return null;

  const colorStyle = URGENCY_CLASSES[info.urgency];
  const description = URGENCY_DESCRIPTIONS[info.urgency];
  const title = `Tempo de espera: ${info.formattedText} (${description})`;

  return (
    <span
      title={title}
      aria-label={title}
      className={`inline-flex min-h-[40px] items-center gap-1.5 border px-2.5 py-1 text-xs font-bold font-mono tabular-nums sm:px-3 sm:text-sm ${colorStyle} ${className}`}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{info.formattedText}</span>
    </span>
  );
}
