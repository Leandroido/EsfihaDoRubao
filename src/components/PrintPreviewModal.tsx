import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { Product } from '@/src/types/catalog';
import type { Order, ReceiptWidth } from '@/src/types/order';
import { ReceiptPrintView } from './ReceiptPrintView';

interface PrintPreviewModalProps {
  order: Order | null;
  products?: readonly Pick<Product, 'id' | 'category'>[];
  open: boolean;
  width: ReceiptWidth;
  leftMarginMm?: number;
  contentWidthMm?: number;
  contentWidthBounds?: { min: number; max: number };
  fontSizePx?: number;
  fontSizeBounds?: { min: number; max: number };
  onChangeWidth: (width: ReceiptWidth) => void;
  onChangeLeftMargin?: (mm: number) => void;
  onChangeContentWidth?: (mm: number) => void;
  onChangeFontSize?: (px: number) => void;
  onPrint: () => void;
  onClose: () => void;
}

/** Modal de prévia da comanda com alternância entre bobina 58mm/80mm, ajuste de largura útil, margem esquerda e fonte. */
export function PrintPreviewModal({
  order,
  products,
  open,
  width,
  leftMarginMm = 2,
  contentWidthMm,
  contentWidthBounds,
  fontSizePx,
  fontSizeBounds,
  onChangeWidth,
  onChangeLeftMargin,
  onChangeContentWidth,
  onChangeFontSize,
  onPrint,
  onClose,
}: PrintPreviewModalProps) {
  const printBtnRef = useAutoFocus<HTMLButtonElement>(open && Boolean(order));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !order) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Imprimir comanda #${order.orderNumber}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E6E2DC] px-5 py-4">
          <h2 className="text-base font-bold text-[#1E1916]">Imprimir comanda #{order.orderNumber}</h2>
          <button
            type="button"
            aria-label="Fechar prévia"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-[#E6E2DC] px-5 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C534E]">Largura do papel</span>
            <div className="flex rounded-lg bg-[#F5F5F4] p-1">
              {(['58mm', '80mm'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onChangeWidth(option)}
                  className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition-colors ${
                    width === option ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E] hover:text-[#1E1916]'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {(onChangeLeftMargin || onChangeContentWidth || onChangeFontSize) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {onChangeLeftMargin && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#5C534E]">Margem esq.</span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F5F5F4] p-1">
                    <button
                      type="button"
                      aria-label="Diminuir margem esquerda"
                      disabled={leftMarginMm <= 0}
                      onClick={() => onChangeLeftMargin(leftMarginMm - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="min-w-[38px] text-center font-mono text-xs font-semibold tabular-nums text-[#1E1916]">
                      {leftMarginMm}mm
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar margem esquerda"
                      disabled={leftMarginMm >= 10}
                      onClick={() => onChangeLeftMargin(leftMarginMm + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
              {onChangeContentWidth && contentWidthMm !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#5C534E]">Área útil</span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F5F5F4] p-1">
                    <button
                      type="button"
                      aria-label="Diminuir área útil"
                      disabled={contentWidthMm <= (contentWidthBounds?.min ?? 38)}
                      onClick={() => onChangeContentWidth(contentWidthMm - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="min-w-[38px] text-center font-mono text-xs font-semibold tabular-nums text-[#1E1916]">
                      {contentWidthMm}mm
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar área útil"
                      disabled={contentWidthMm >= (contentWidthBounds?.max ?? 80)}
                      onClick={() => onChangeContentWidth(contentWidthMm + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
              {onChangeFontSize && fontSizePx !== undefined && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#5C534E]">Tamanho fonte</span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F5F5F4] p-1">
                    <button
                      type="button"
                      aria-label="Diminuir tamanho da fonte"
                      disabled={fontSizePx <= (fontSizeBounds?.min ?? 8)}
                      onClick={() => onChangeFontSize(fontSizePx - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      -
                    </button>
                    <span className="min-w-[38px] text-center font-mono text-xs font-semibold tabular-nums text-[#1E1916]">
                      {fontSizePx}px
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar tamanho da fonte"
                      disabled={fontSizePx >= (fontSizeBounds?.max ?? 18)}
                      onClick={() => onChangeFontSize(fontSizePx + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="overflow-y-auto bg-[#FAF9F6] p-5">
          <ReceiptPrintView
            order={order}
            products={products}
            width={width}
            leftMarginMm={leftMarginMm}
            contentWidthMm={contentWidthMm}
            fontSizePx={fontSizePx}
            preview
          />
        </div>

        <div className="flex gap-2.5 border-t border-[#E6E2DC] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] bg-white text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
          >
            Fechar
          </button>
          <button
            ref={printBtnRef}
            type="button"
            onClick={onPrint}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] focus:ring-2 focus:ring-[#B73116]/40 focus:outline-none"
          >
            <Printer className="h-4 w-4" />
            Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}
