import type { CSSProperties } from 'react';
import type { DailyFeesReport, ReceiptWidth } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr, formatTimeFromIso } from '@/src/utils/date';
import { groupFeesByMotoboy } from '@/src/utils/feesReportGroup';

interface DailyFeesPrintViewProps {
  report: DailyFeesReport | null;
  width: ReceiptWidth;
  leftMarginMm?: number;
  contentWidthMm?: number;
  fontSizePx?: number;
  preview?: boolean;
}

/**
 * Relatório compacto otimizado para bobina térmica (58mm/80mm) com taxas de entrega
 * e soma da diária fixa + taxas por motoboy no fechamento do dia.
 */
export function DailyFeesPrintView({
  report,
  width,
  leftMarginMm = 2,
  contentWidthMm,
  fontSizePx,
  preview = false,
}: DailyFeesPrintViewProps) {
  if (!report) return null;

  const is58 = width === '58mm';
  const effectiveWidthMm = contentWidthMm ?? (is58 ? 44 : 72);
  const effectiveFontSizePx = fontSizePx ?? (is58 ? 10 : 11);
  const widthClass = is58
    ? 'receipt-paper-58 max-w-full box-border'
    : 'receipt-paper-80 max-w-full box-border';
  const previewPadding = is58 ? 'p-1.5' : 'p-2.5';
  const containerClass = preview
    ? `${widthClass} mx-auto border border-dashed border-neutral-400 bg-white ${previewPadding} font-mono leading-snug text-black shadow-sm break-words [overflow-wrap:anywhere]`
    : `print-only hidden ${widthClass} bg-white font-mono leading-snug text-black break-words [overflow-wrap:anywhere]`;
  const receiptStyle = {
    '--receipt-left-margin': `${leftMarginMm}mm`,
    '--receipt-width': `${effectiveWidthMm}mm`,
    '--receipt-font-size': `${effectiveFontSizePx}px`,
  } as CSSProperties;

  const groups = groupFeesByMotoboy(report.orders, report.motoboys);
  const totalDailyCents = groups.reduce((acc, g) => acc + g.dailyAmountCents, 0);
  const hasAnyDaily = groups.some((g) => g.hasDailyEntry);

  return (
    <article className={containerClass} style={receiptStyle} aria-label="Relatório térmico das taxas do dia">
      <div className="border-b border-dashed border-black pb-2 text-center">
        <h2 className="text-[1.25em] font-bold tracking-tight">ESFIHA DO RUBÃO</h2>
        <p className="text-[0.85em] tracking-wider">DESDE 1982</p>
        <p className="mt-0.5 font-bold">TAXAS DE ENTREGA</p>
        <p>{formatDateBr(report.date)}</p>
      </div>

      <div className="border-b border-dashed border-black py-1.5">
        {report.orders.length === 0 ? (
          <p className="py-1 text-center">Nenhuma entrega registrada.</p>
        ) : (
          <div className="space-y-2.5">
            {groups.map((group) => (
              <section key={group.key} className="space-y-1 border-b border-dotted border-black pb-1.5 last:border-b-0 last:pb-0">
                <div className="flex items-start justify-between gap-1.5 font-bold uppercase">
                  <span className="min-w-0 flex-1">{group.label}</span>
                  <span className="shrink-0 tabular-nums">
                    {formatCents(group.hasDailyEntry ? group.totalPayoutCents : group.totalFeesCents)}
                  </span>
                </div>
                <p className="text-[85%]">
                  {group.orders.length} {group.orders.length === 1 ? 'entrega' : 'entregas'}
                </p>
                <ul className="space-y-1">
                  {group.orders.map((order) => (
                    <li key={order.id}>
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="min-w-0 flex-1 font-semibold">
                          {order.address.neighborhood || order.address.street || 'Entrega'}
                        </span>
                        <span className="shrink-0 tabular-nums">{formatCents(order.deliveryFeeCents)}</span>
                      </div>
                      <p className="text-[90%]">
                        #{order.orderNumber} · {formatTimeFromIso(order.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
                {group.hasDailyEntry && (
                  <div className="space-y-0.5 border-t border-dotted border-black pt-1 text-[90%]">
                    <div className="flex justify-between gap-2">
                      <span>Diária</span>
                      <span className="shrink-0 tabular-nums">{formatCents(group.dailyAmountCents)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Taxas</span>
                      <span className="shrink-0 tabular-nums">{formatCents(group.totalFeesCents)}</span>
                    </div>
                    <div className="flex justify-between gap-2 font-bold">
                      <span>Diária + taxas</span>
                      <span className="shrink-0 tabular-nums">{formatCents(group.totalPayoutCents)}</span>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-0.5 py-1.5">
        <div className="flex justify-between gap-2">
          <span>Entregas</span>
          <span className="shrink-0 tabular-nums">{report.orders.length}</span>
        </div>
        {hasAnyDaily && (
          <div className="flex justify-between gap-2">
            <span>Diárias</span>
            <span className="shrink-0 tabular-nums">{formatCents(totalDailyCents)}</span>
          </div>
        )}
        <div className={`flex justify-between gap-2 ${hasAnyDaily ? '' : 'pt-0.5 text-[1.15em] font-bold'}`}>
          <span>{hasAnyDaily ? 'Taxas' : 'TOTAL TAXAS'}</span>
          <span className="shrink-0 tabular-nums">{formatCents(report.totalFeesCents)}</span>
        </div>
        {hasAnyDaily && (
          <div className="flex justify-between gap-2 pt-0.5 text-[1.15em] font-bold">
            <span>TOTAL GERAL</span>
            <span className="shrink-0 tabular-nums">{formatCents(totalDailyCents + report.totalFeesCents)}</span>
          </div>
        )}
      </div>
    </article>
  );
}
