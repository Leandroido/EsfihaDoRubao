import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyFeesReport, Order, ReceiptWidth } from '@/src/types/order';

const WIDTH_STORAGE_KEY = 'esfihadorubao:receipt-width';
const LEFT_MARGIN_STORAGE_KEY = 'esfihadorubao:receipt-left-margin-mm';
const CONTENT_WIDTH_58_KEY = 'esfihadorubao:receipt-content-width-58mm';
const CONTENT_WIDTH_80_KEY = 'esfihadorubao:receipt-content-width-80mm';
const FONT_SIZE_58_KEY = 'esfihadorubao:receipt-font-size-58mm';
const FONT_SIZE_80_KEY = 'esfihadorubao:receipt-font-size-80mm';
const DEFAULT_LEFT_MARGIN_MM = 2;
const DEFAULT_CONTENT_WIDTH_MM: Record<ReceiptWidth, number> = { '58mm': 44, '80mm': 72 };
const CONTENT_WIDTH_BOUNDS: Record<ReceiptWidth, { min: number; max: number }> = {
  '58mm': { min: 38, max: 52 },
  '80mm': { min: 62, max: 80 },
};
const DEFAULT_FONT_SIZE_PX: Record<ReceiptWidth, number> = { '58mm': 10, '80mm': 11 };
const FONT_SIZE_BOUNDS: Record<ReceiptWidth, { min: number; max: number }> = {
  '58mm': { min: 8, max: 16 },
  '80mm': { min: 9, max: 18 },
};

function clampLeftMarginMm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LEFT_MARGIN_MM;
  return Math.max(0, Math.min(10, Math.round(value)));
}

function clampContentWidthMm(paper: ReceiptWidth, value: number): number {
  const { min, max } = CONTENT_WIDTH_BOUNDS[paper];
  if (!Number.isFinite(value)) return DEFAULT_CONTENT_WIDTH_MM[paper];
  return Math.max(min, Math.min(max, Math.round(value)));
}

function clampFontSizePx(paper: ReceiptWidth, value: number): number {
  const { min, max } = FONT_SIZE_BOUNDS[paper];
  if (!Number.isFinite(value)) return DEFAULT_FONT_SIZE_PX[paper];
  return Math.max(min, Math.min(max, Math.round(value)));
}

function readStoredContentWidth(paper: ReceiptWidth): number {
  const key = paper === '58mm' ? CONTENT_WIDTH_58_KEY : CONTENT_WIDTH_80_KEY;
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? DEFAULT_CONTENT_WIDTH_MM[paper] : clampContentWidthMm(paper, Number(saved));
  } catch {
    return DEFAULT_CONTENT_WIDTH_MM[paper];
  }
}

function readStoredFontSize(paper: ReceiptWidth): number {
  const key = paper === '58mm' ? FONT_SIZE_58_KEY : FONT_SIZE_80_KEY;
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? DEFAULT_FONT_SIZE_PX[paper] : clampFontSizePx(paper, Number(saved));
  } catch {
    return DEFAULT_FONT_SIZE_PX[paper];
  }
}

/**
 * Controla o pedido selecionado para impressão térmica, prévia, largura da bobina (58mm/80mm), área útil, margem esquerda e fonte.
 */
export function usePrintOrder() {
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [feesReportToPrint, setFeesReportToPrint] = useState<DailyFeesReport | null>(null);
  const [feesPreviewOpen, setFeesPreviewOpen] = useState(false);
  const printTimerRef = useRef<number | null>(null);
  const [receiptWidth, setReceiptWidthState] = useState<ReceiptWidth>(() => {
    try {
      const saved = localStorage.getItem(WIDTH_STORAGE_KEY);
      return saved === '58mm' || saved === '80mm' ? saved : '80mm';
    } catch {
      return '80mm';
    }
  });
  const [receiptLeftMarginMm, setReceiptLeftMarginState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(LEFT_MARGIN_STORAGE_KEY);
      return saved === null ? DEFAULT_LEFT_MARGIN_MM : clampLeftMarginMm(Number(saved));
    } catch {
      return DEFAULT_LEFT_MARGIN_MM;
    }
  });
  const [contentWidthsMm, setContentWidthsMm] = useState<Record<ReceiptWidth, number>>(() => ({
    '58mm': readStoredContentWidth('58mm'),
    '80mm': readStoredContentWidth('80mm'),
  }));
  const [fontSizesPx, setFontSizesPx] = useState<Record<ReceiptWidth, number>>(() => ({
    '58mm': readStoredFontSize('58mm'),
    '80mm': readStoredFontSize('80mm'),
  }));

  useEffect(() => () => {
    if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
  }, []);

  const scheduleBrowserPrint = useCallback((delayMs: number) => {
    if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
    printTimerRef.current = window.setTimeout(() => {
      printTimerRef.current = null;
      try { window.print(); } catch { /* noop em ambientes sem suporte a impressão */ }
    }, delayMs);
  }, []);

  const setReceiptWidth = useCallback((width: ReceiptWidth) => {
    setReceiptWidthState(width);
    try { localStorage.setItem(WIDTH_STORAGE_KEY, width); } catch { /* noop */ }
  }, []);

  const setReceiptLeftMarginMm = useCallback((mm: number) => {
    const next = clampLeftMarginMm(mm);
    setReceiptLeftMarginState(next);
    try { localStorage.setItem(LEFT_MARGIN_STORAGE_KEY, String(next)); } catch { /* noop */ }
  }, []);

  const receiptContentWidthMm = contentWidthsMm[receiptWidth];

  const setReceiptContentWidthMm = useCallback((mm: number) => {
    const next = clampContentWidthMm(receiptWidth, mm);
    setContentWidthsMm((prev) => ({ ...prev, [receiptWidth]: next }));
    const key = receiptWidth === '58mm' ? CONTENT_WIDTH_58_KEY : CONTENT_WIDTH_80_KEY;
    try { localStorage.setItem(key, String(next)); } catch { /* noop */ }
  }, [receiptWidth]);

  const receiptFontSizePx = fontSizesPx[receiptWidth];

  const setReceiptFontSizePx = useCallback((px: number) => {
    const next = clampFontSizePx(receiptWidth, px);
    setFontSizesPx((prev) => ({ ...prev, [receiptWidth]: next }));
    const key = receiptWidth === '58mm' ? FONT_SIZE_58_KEY : FONT_SIZE_80_KEY;
    try { localStorage.setItem(key, String(next)); } catch { /* noop */ }
  }, [receiptWidth]);

  const triggerBrowserPrint = useCallback((order: Order) => {
    setFeesReportToPrint(null);
    setOrderToPrint(order);
    scheduleBrowserPrint(80);
  }, [scheduleBrowserPrint]);

  const openPrintPreview = useCallback((order: Order) => {
    setFeesPreviewOpen(false);
    setFeesReportToPrint(null);
    setOrderToPrint(order);
    setPreviewOpen(true);
  }, []);

  /** Abre a prévia da comanda imediatamente e tenta disparar window.print() após a renderização. */
  const openAndPrint = useCallback((order: Order) => {
    setFeesPreviewOpen(false);
    setFeesReportToPrint(null);
    setOrderToPrint(order);
    setPreviewOpen(true);
    scheduleBrowserPrint(150);
  }, [scheduleBrowserPrint]);

  const closePrintPreview = useCallback(() => {
    setPreviewOpen(false);
  }, []);

  const openFeesPreview = useCallback((report: DailyFeesReport) => {
    setPreviewOpen(false);
    setOrderToPrint(null);
    setFeesReportToPrint(report);
    setFeesPreviewOpen(true);
  }, []);

  const triggerFeesPrint = useCallback((report: DailyFeesReport) => {
    setOrderToPrint(null);
    setFeesReportToPrint(report);
    scheduleBrowserPrint(80);
  }, [scheduleBrowserPrint]);

  const closeFeesPreview = useCallback(() => {
    setFeesPreviewOpen(false);
  }, []);

  return {
    orderToPrint,
    previewOpen,
    feesReportToPrint,
    feesPreviewOpen,
    receiptWidth,
    receiptLeftMarginMm,
    receiptContentWidthMm,
    receiptContentWidthBounds: CONTENT_WIDTH_BOUNDS[receiptWidth],
    receiptFontSizePx,
    receiptFontSizeBounds: FONT_SIZE_BOUNDS[receiptWidth],
    setReceiptWidth,
    setReceiptLeftMarginMm,
    setReceiptContentWidthMm,
    setReceiptFontSizePx,
    triggerBrowserPrint,
    openPrintPreview,
    openAndPrint,
    closePrintPreview,
    openFeesPreview,
    triggerFeesPrint,
    closeFeesPreview,
  };
}
