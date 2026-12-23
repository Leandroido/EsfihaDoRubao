import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order, ReceiptWidth } from '@/src/types/order';

const WIDTH_STORAGE_KEY = 'esfihadorubao:receipt-width';

/**
 * Controla o pedido selecionado para impressão térmica, prévia e largura da bobina (58mm/80mm).
 */
export function usePrintOrder() {
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const printTimerRef = useRef<number | null>(null);
  const [receiptWidth, setReceiptWidthState] = useState<ReceiptWidth>(() => {
    try {
      const saved = localStorage.getItem(WIDTH_STORAGE_KEY);
      return saved === '58mm' || saved === '80mm' ? saved : '80mm';
    } catch {
      return '80mm';
    }
  });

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

  const triggerBrowserPrint = useCallback((order: Order) => {
    setOrderToPrint(order);
    scheduleBrowserPrint(80);
  }, [scheduleBrowserPrint]);

  const openPrintPreview = useCallback((order: Order) => {
    setOrderToPrint(order);
    setPreviewOpen(true);
  }, []);

  /** Abre a prévia da comanda imediatamente e tenta disparar window.print() após a renderização. */
  const openAndPrint = useCallback((order: Order) => {
    setOrderToPrint(order);
    setPreviewOpen(true);
    scheduleBrowserPrint(150);
  }, [scheduleBrowserPrint]);

  const closePrintPreview = useCallback(() => {
    setPreviewOpen(false);
  }, []);

  return {
    orderToPrint,
    previewOpen,
    receiptWidth,
    setReceiptWidth,
    triggerBrowserPrint,
    openPrintPreview,
    openAndPrint,
    closePrintPreview,
  };
}
