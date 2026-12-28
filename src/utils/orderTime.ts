import type { OrderStatus } from '@/src/types/order';

export type WaitTimeUrgency = 'green' | 'yellow' | 'red' | 'completed';

export interface OrderWaitTimeInfo {
  elapsedMinutes: number;
  formattedText: string;
  urgency: WaitTimeUrgency;
  isFinished: boolean;
}

/** Formata a duração em minutos em texto legível (< 1 min, 15 min, 1h, 1h 15min). */
export function formatWaitDuration(minutes: number): string {
  const safe = Math.max(0, Math.trunc(minutes));
  if (safe < 1) return '< 1 min';
  if (safe < 60) return `${safe} min`;
  const hours = Math.trunc(safe / 60);
  const remainingMinutes = safe % 60;
  return remainingMinutes === 0 ? `${hours}h` : `${hours}h ${remainingMinutes}min`;
}

/** Determina o nível de urgência por tempo: verde até 30 min, amarelo até 1h, vermelho após 1h. */
export function getWaitTimeUrgency(minutes: number): 'green' | 'yellow' | 'red' {
  if (minutes <= 30) return 'green';
  if (minutes <= 60) return 'yellow';
  return 'red';
}

/** Calcula os minutos decorridos entre uma data ISO e o tempo de referência. */
export function calculateElapsedMinutes(isoString: string, referenceMs: number = Date.now()): number {
  const parsed = new Date(isoString).getTime();
  if (Number.isNaN(parsed)) return 0;
  const diffMs = Math.max(0, referenceMs - parsed);
  return Math.floor(diffMs / 60_000);
}

/** Retorna informações consolidadas de tempo de espera e urgência para o card de pedido. */
export function getOrderWaitTimeInfo(
  createdAtIso: string,
  status: OrderStatus,
  updatedAtIso?: string,
  referenceMs: number = Date.now(),
): OrderWaitTimeInfo | null {
  if (status === 'cancelado') return null;

  if (status === 'concluido') {
    const startMs = new Date(createdAtIso).getTime();
    const endMs = updatedAtIso ? new Date(updatedAtIso).getTime() : NaN;
    const diffMs = !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs ? endMs - startMs : 0;
    const minutes = Math.max(1, Math.round(diffMs / 60_000));
    return {
      elapsedMinutes: minutes,
      formattedText: formatWaitDuration(minutes),
      urgency: 'completed',
      isFinished: true,
    };
  }

  const elapsedMinutes = calculateElapsedMinutes(createdAtIso, referenceMs);
  return {
    elapsedMinutes,
    formattedText: formatWaitDuration(elapsedMinutes),
    urgency: getWaitTimeUrgency(elapsedMinutes),
    isFinished: false,
  };
}

/** Retorna a classe de borda do card de acordo com a urgência do tempo de espera. */
export function getOrderCardBorderClass(urgency?: WaitTimeUrgency | null): string {
  if (urgency === 'green') return 'border-2 border-emerald-500';
  if (urgency === 'yellow') return 'border-2 border-amber-500';
  if (urgency === 'red') return 'border-2 border-red-500';
  return 'border-2 border-[#E6E2DC]';
}

