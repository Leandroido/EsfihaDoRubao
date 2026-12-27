import type { ReceiptWidth } from '@/src/types/order';

const WIDTH_STORAGE_KEY = 'esfihadorubao:receipt-width';
const LEFT_MARGIN_STORAGE_KEY = 'esfihadorubao:receipt-left-margin-mm';
const CONTENT_WIDTH_KEYS: Record<ReceiptWidth, string> = {
  '58mm': 'esfihadorubao:receipt-content-width-58mm',
  '80mm': 'esfihadorubao:receipt-content-width-80mm',
};
const FONT_SIZE_KEYS: Record<ReceiptWidth, string> = {
  '58mm': 'esfihadorubao:receipt-font-size-58mm',
  '80mm': 'esfihadorubao:receipt-font-size-80mm',
};

export const DEFAULT_LEFT_MARGIN_MM = 2;
export const DEFAULT_CONTENT_WIDTH_MM: Record<ReceiptWidth, number> = { '58mm': 44, '80mm': 72 };
export const CONTENT_WIDTH_BOUNDS: Record<ReceiptWidth, { min: number; max: number }> = {
  '58mm': { min: 38, max: 52 },
  '80mm': { min: 62, max: 80 },
};
export const DEFAULT_FONT_SIZE_PX: Record<ReceiptWidth, number> = { '58mm': 10, '80mm': 11 };
export const FONT_SIZE_BOUNDS: Record<ReceiptWidth, { min: number; max: number }> = {
  '58mm': { min: 8, max: 16 },
  '80mm': { min: 9, max: 18 },
};

function clampRange(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Limita a margem esquerda da comanda térmica entre 0mm e 10mm. */
export function clampLeftMarginMm(value: number): number {
  return clampRange(value, 0, 10, DEFAULT_LEFT_MARGIN_MM);
}

/** Limita a área útil da bobina conforme a largura do papel (58mm ou 80mm). */
export function clampContentWidthMm(paper: ReceiptWidth, value: number): number {
  const { min, max } = CONTENT_WIDTH_BOUNDS[paper];
  return clampRange(value, min, max, DEFAULT_CONTENT_WIDTH_MM[paper]);
}

/** Limita o tamanho da fonte térmica em pixels conforme a largura do papel. */
export function clampFontSizePx(paper: ReceiptWidth, value: number): number {
  const { min, max } = FONT_SIZE_BOUNDS[paper];
  return clampRange(value, min, max, DEFAULT_FONT_SIZE_PX[paper]);
}

function readStorageItem(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStorageItem(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* noop */ }
}

/** Lê a largura da bobina térmica salva em localStorage (padrão 80mm). */
export function readStoredReceiptWidth(): ReceiptWidth {
  const saved = readStorageItem(WIDTH_STORAGE_KEY);
  return saved === '58mm' || saved === '80mm' ? saved : '80mm';
}

/** Persiste a largura da bobina térmica selecionada em localStorage. */
export function saveStoredReceiptWidth(width: ReceiptWidth): void {
  writeStorageItem(WIDTH_STORAGE_KEY, width);
}

/** Lê a margem esquerda salva em localStorage aplicando os limites válidos. */
export function readStoredLeftMarginMm(): number {
  const saved = readStorageItem(LEFT_MARGIN_STORAGE_KEY);
  return saved === null ? DEFAULT_LEFT_MARGIN_MM : clampLeftMarginMm(Number(saved));
}

/** Persiste a margem esquerda já validada em localStorage. */
export function saveStoredLeftMarginMm(mm: number): void {
  writeStorageItem(LEFT_MARGIN_STORAGE_KEY, String(mm));
}

/** Lê a área útil salva para a bobina informada ou retorna o padrão. */
export function readStoredContentWidth(paper: ReceiptWidth): number {
  const saved = readStorageItem(CONTENT_WIDTH_KEYS[paper]);
  return saved === null ? DEFAULT_CONTENT_WIDTH_MM[paper] : clampContentWidthMm(paper, Number(saved));
}

/** Persiste a área útil já validada para a bobina informada. */
export function saveStoredContentWidth(paper: ReceiptWidth, mm: number): void {
  writeStorageItem(CONTENT_WIDTH_KEYS[paper], String(mm));
}

/** Lê o tamanho da fonte salvo para a bobina informada ou retorna o padrão. */
export function readStoredFontSize(paper: ReceiptWidth): number {
  const saved = readStorageItem(FONT_SIZE_KEYS[paper]);
  return saved === null ? DEFAULT_FONT_SIZE_PX[paper] : clampFontSizePx(paper, Number(saved));
}

/** Persiste o tamanho da fonte já validado para a bobina informada. */
export function saveStoredFontSize(paper: ReceiptWidth, px: number): void {
  writeStorageItem(FONT_SIZE_KEYS[paper], String(px));
}
