import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyFeesReport, Order, ReceiptWidth } from '@/src/types/order';
import {
  clampContentWidthMm,
  clampFontSizePx,
  clampLeftMarginMm,
  CONTENT_WIDTH_BOUNDS,
  FONT_SIZE_BOUNDS,
  readStoredContentWidth,
  readStoredFontSize,
  readStoredLeftMarginMm,
  readStoredReceiptWidth,
  saveStoredContentWidth,
  saveStoredFontSize,
  saveStoredLeftMarginMm,
  saveStoredReceiptWidth,
} from '@/src/utils/receiptPrintPrefs';

/** Controla o pedido selecionado para impressão térmica, prévia, bobina (58mm/80mm), área útil, margem esquerda e fonte. */
export function usePrintOrder() {
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [feesReportToPrint, setFeesReportToPrint] = useState<DailyFeesReport | null>(null);
  const [feesPreviewOpen, setFeesPreviewOpen] = useState(false);
  const printTimerRef = useRef<number | null>(null);
  const [receiptWidth, setReceiptWidthState] = useState<ReceiptWidth>(readStoredReceiptWidth);
  const [receiptLeftMarginMm, setReceiptLeftMarginState] = useState<number>(readStoredLeftMarginMm);
  const [contentWidthsMm, setContentWidthsMm] = useState<Record<ReceiptWidth, number>>(() => (
    { '58mm': readStoredContentWidth('58mm'), '80mm': readStoredContentWidth('80mm') }
  ));
  const [fontSizesPx, setFontSizesPx] = useState<Record<ReceiptWidth, number>>(() => (
    { '58mm': readStoredFontSize('58mm'), '80mm': readStoredFontSize('80mm') }
  ));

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
    saveStoredReceiptWidth(width);
  }, []);

  const setReceiptLeftMarginMm = useCallback((mm: number) => {
    const next = clampLeftMarginMm(mm);
    setReceiptLeftMarginState(next);
    saveStoredLeftMarginMm(next);
  }, []);

  const setReceiptContentWidthMm = useCallback((mm: number) => {
    const next = clampContentWidthMm(receiptWidth, mm);
    setContentWidthsMm((prev) => ({ ...prev, [receiptWidth]: next }));
    saveStoredContentWidth(receiptWidth, next);
  }, [receiptWidth]);

  const setReceiptFontSizePx = useCallback((px: number) => {
    const next = clampFontSizePx(receiptWidth, px);
    setFontSizesPx((prev) => ({ ...prev, [receiptWidth]: next }));
    saveStoredFontSize(receiptWidth, next);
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
    openPrintPreview(order);
    scheduleBrowserPrint(150);
  }, [openPrintPreview, scheduleBrowserPrint]);

  const closePrintPreview = useCallback(() => setPreviewOpen(false), []);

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

  const closeFeesPreview = useCallback(() => setFeesPreviewOpen(false), []);

  return {
    orderToPrint, previewOpen, feesReportToPrint, feesPreviewOpen,
    receiptWidth, receiptLeftMarginMm,
    receiptContentWidthMm: contentWidthsMm[receiptWidth],
    receiptContentWidthBounds: CONTENT_WIDTH_BOUNDS[receiptWidth],
    receiptFontSizePx: fontSizesPx[receiptWidth],
    receiptFontSizeBounds: FONT_SIZE_BOUNDS[receiptWidth],
    setReceiptWidth, setReceiptLeftMarginMm, setReceiptContentWidthMm, setReceiptFontSizePx,
    triggerBrowserPrint, openPrintPreview, openAndPrint, closePrintPreview,
    openFeesPreview, triggerFeesPrint, closeFeesPreview,
  };
}
