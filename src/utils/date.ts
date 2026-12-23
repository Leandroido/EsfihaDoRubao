/**
 * Retorna a data local no formato ISO YYYY-MM-DD para agrupar pedidos do dia.
 */
export function getLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formata um timestamp ISO para horário curto HH:MM em pt-BR.
 */
export function formatTimeFromIso(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '--:--';
  return parsed.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Converte uma data YYYY-MM-DD para o formato brasileiro DD/MM/YYYY.
 */
export function formatDateBr(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Gera um identificador curto e legível de pedido baseado no horário atual.
 */
export function generateOrderNumber(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}${mm}-${ss}`;
}

/** Desloca uma data YYYY-MM-DD por uma quantidade inteira de dias (ex.: -6 para últimos 7 dias). */
export function shiftLocalDateIso(dateIso: string, offsetDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setDate(date.getDate() + Math.trunc(offsetDays));
  return getLocalDateIso(date);
}

/** Retorna o primeiro dia do mês corrente no formato YYYY-MM-DD. */
export function getMonthStartIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}
