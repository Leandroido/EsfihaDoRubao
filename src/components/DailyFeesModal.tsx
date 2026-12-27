import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { DailyFeesReport, ReceiptWidth } from '@/src/types/order';
import { formatDateBr } from '@/src/utils/date';
import { DailyFeesPrintView } from './DailyFeesPrintView';

interface DailyFeesModalProps {
  report: DailyFeesReport | null;
  open: boolean;
  width: ReceiptWidth;
  leftMarginMm?: number;
  contentWidthMm?: number;
  fontSizePx?: number;
  onChangeWidth: (width: ReceiptWidth) => void;
  onPrint: () => void;
  onClose: () => void;
}

/** Modal de conferência e prévia térmica das taxas de entrega do dia com opção de impressão. */
export function DailyFeesModal({
  report,
  open,
  width,
  leftMarginMm = 2,
  contentWidthMm,
  fontSizePx,
  onChangeWidth,
  onPrint,
  onClose,
}: DailyFeesModalProps) {
  const printBtnRef = useAutoFocus<HTMLButtonElement>(open && Boolean(report));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !report) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Taxas do dia ${formatDateBr(report.date)}`}
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E6E2DC] px-5 py-4">
          <h2 className="text-base font-bold text-[#1E1916]">Taxas do dia · {formatDateBr(report.date)}</h2>
          <button
            type="button"
            aria-label="Fechar taxas do dia"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#E6E2DC] px-5 py-3">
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

        <div className="overflow-y-auto bg-[#FAF9F6] p-5">
          <DailyFeesPrintView
            report={report}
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
            Imprimir taxas
          </button>
        </div>
      </div>
    </div>
  );
}
