const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/**
 * Formata um valor inteiro em centavos para moeda brasileira (ex.: 1250 -> "R$ 12,50").
 */
export function formatCents(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  return BRL_FORMATTER.format(safeCents / 100);
}

/**
 * Converte texto digitado pelo usuário (ex.: "12,50", "12.5" ou "1.234,56") em centavos inteiros.
 * Retorna null quando o texto estiver vazio ou inválido.
 */
export function parseReaisToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/^R\$/i, '');
  if (!cleaned) return null;

  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned;

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

/**
 * Converte centavos inteiros em string decimal para campos de edição (ex.: 1250 -> "12,50").
 */
export function formatCentsToInput(cents: number): string {
  if (!Number.isFinite(cents) || cents < 0) return '0,00';
  return (Math.trunc(cents) / 100).toFixed(2).replace('.', ',');
}

/**
 * Converte texto decimal com sinal opcional (ex.: "-3,50" ou "7,00") em centavos inteiros.
 * Usado no ajuste automático de desconto para pedidos 99/iFood.
 */
export function parseSignedReaisToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/^R\$/i, '');
  if (!cleaned) return null;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const cents = parseReaisToCents(unsigned);
  if (cents === null) return null;
  return negative && cents > 0 ? -cents : cents;
}

/**
 * Formata centavos com sinal opcional para campos de edição (ex.: -350 -> "-3,50", 700 -> "7,00").
 */
export function formatSignedCentsToInput(cents: number): string {
  if (!Number.isFinite(cents) || Math.trunc(cents) === 0) return '';
  const intCents = Math.trunc(cents);
  return `${intCents < 0 ? '-' : ''}${(Math.abs(intCents) / 100).toFixed(2).replace('.', ',')}`;
}

/**
 * Aplica máscara monetária preenchendo os centavos da direita para a esquerda
 * (ex.: "6" -> "0,06", "600" -> "6,00", "6,008" -> "60,08"). Retorna "" sem dígitos.
 */
export function formatCurrencyMask(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const cents = Math.min(10_000_000, Number(digits));
  if (!Number.isFinite(cents)) return '';
  return formatCentsToInput(cents);
}
