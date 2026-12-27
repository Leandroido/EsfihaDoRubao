import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clampContentWidthMm,
  clampFontSizePx,
  clampLeftMarginMm,
  readStoredContentWidth,
  readStoredFontSize,
  readStoredLeftMarginMm,
  readStoredReceiptWidth,
  saveStoredContentWidth,
  saveStoredFontSize,
  saveStoredLeftMarginMm,
  saveStoredReceiptWidth,
} from './receiptPrintPrefs';

describe('receiptPrintPrefs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('limita margem esquerda, área útil e tamanho da fonte respeitando os intervalos válidos', () => {
    expect(clampLeftMarginMm(Number.NaN)).toBe(2);
    expect(clampLeftMarginMm(-5)).toBe(0);
    expect(clampLeftMarginMm(25)).toBe(10);

    expect(clampContentWidthMm('58mm', Number.POSITIVE_INFINITY)).toBe(44);
    expect(clampContentWidthMm('58mm', 30)).toBe(38);
    expect(clampContentWidthMm('80mm', 95)).toBe(80);

    expect(clampFontSizePx('58mm', Number.NaN)).toBe(10);
    expect(clampFontSizePx('58mm', 4)).toBe(8);
    expect(clampFontSizePx('80mm', 22)).toBe(18);
  });

  it('salva e lê preferências de bobina, margem, área útil e fonte em localStorage', () => {
    expect(readStoredReceiptWidth()).toBe('80mm');
    expect(readStoredLeftMarginMm()).toBe(2);
    expect(readStoredContentWidth('58mm')).toBe(44);
    expect(readStoredFontSize('80mm')).toBe(11);

    saveStoredReceiptWidth('58mm');
    saveStoredLeftMarginMm(4);
    saveStoredContentWidth('58mm', 48);
    saveStoredFontSize('80mm', 14);

    expect(readStoredReceiptWidth()).toBe('58mm');
    expect(readStoredLeftMarginMm()).toBe(4);
    expect(readStoredContentWidth('58mm')).toBe(48);
    expect(readStoredFontSize('80mm')).toBe(14);
  });

  it('retorna valores padrão sem lançar erro quando localStorage falha', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });

    expect(() => saveStoredReceiptWidth('58mm')).not.toThrow();
    expect(readStoredReceiptWidth()).toBe('80mm');
    expect(readStoredLeftMarginMm()).toBe(2);
    expect(readStoredContentWidth('58mm')).toBe(44);
    expect(readStoredFontSize('80mm')).toBe(11);
  });
});
