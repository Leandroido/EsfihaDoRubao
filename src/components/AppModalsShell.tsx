import { DailyFeesModal } from '@/src/components/DailyFeesModal';
import { DailyFeesPrintView } from '@/src/components/DailyFeesPrintView';
import { PrintPreviewModal } from '@/src/components/PrintPreviewModal';
import { ReceiptPrintView } from '@/src/components/ReceiptPrintView';
import type { usePrintOrder } from '@/src/hooks/usePrintOrder';
import type { Product } from '@/src/types/catalog';

interface AppModalsShellProps {
  printer: ReturnType<typeof usePrintOrder>;
  products: Product[];
  onClosePrintPreview: () => void;
}

/** Container de modais e visualizações de impressão térmica de comandas e relatório diário de taxas. */
export function AppModalsShell({
  printer,
  products,
  onClosePrintPreview,
}: AppModalsShellProps) {
  return (
    <>
      <PrintPreviewModal
        order={printer.orderToPrint}
        products={products}
        open={printer.previewOpen}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        contentWidthBounds={printer.receiptContentWidthBounds}
        fontSizePx={printer.receiptFontSizePx}
        fontSizeBounds={printer.receiptFontSizeBounds}
        onChangeWidth={printer.setReceiptWidth}
        onChangeLeftMargin={printer.setReceiptLeftMarginMm}
        onChangeContentWidth={printer.setReceiptContentWidthMm}
        onChangeFontSize={printer.setReceiptFontSizePx}
        onPrint={() => { if (printer.orderToPrint) printer.triggerBrowserPrint(printer.orderToPrint); }}
        onClose={onClosePrintPreview}
      />
      <ReceiptPrintView
        order={printer.orderToPrint}
        products={products}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
      />
      <DailyFeesModal
        report={printer.feesReportToPrint}
        open={printer.feesPreviewOpen}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
        onChangeWidth={printer.setReceiptWidth}
        onPrint={() => { if (printer.feesReportToPrint) printer.triggerFeesPrint(printer.feesReportToPrint); }}
        onClose={printer.closeFeesPreview}
      />
      <DailyFeesPrintView
        report={printer.feesReportToPrint}
        width={printer.receiptWidth}
        leftMarginMm={printer.receiptLeftMarginMm}
        contentWidthMm={printer.receiptContentWidthMm}
        fontSizePx={printer.receiptFontSizePx}
      />
    </>
  );
}
