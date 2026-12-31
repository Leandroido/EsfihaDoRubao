import { Clock } from 'lucide-react';
import type { OrderEtaInfo } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import type { OrderTotals } from '@/src/utils/orderMath';

interface OrderDiscountAndTotalsProps {
  discountText: string;
  isAutoDiscount?: boolean;
  isPickup: boolean;
  totals: OrderTotals;
  displayTotalCents?: number;
  hasItems?: boolean;
  etaInfo?: OrderEtaInfo;
  onChangeDiscount: (value: string) => void;
}

/** Campo de desconto no total, previsão de tempo e resumo financeiro do pedido. */
export function OrderDiscountAndTotals({
  discountText,
  isAutoDiscount = false,
  isPickup,
  totals,
  displayTotalCents,
  hasItems = false,
  etaInfo,
  onChangeDiscount,
}: OrderDiscountAndTotalsProps) {
  const showEta = hasItems && etaInfo?.etaMinutes !== undefined;

  return (
    <div className="space-y-2 border-t border-[#E6E2DC] pt-3">
      {showEta && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1E1916]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
            <span>
              Previsão total: <strong className="font-mono font-bold tabular-nums">~{etaInfo.etaMinutes} min</strong>
            </span>
          </span>
          <span className="text-[11px] text-[#5C534E]">
            {etaInfo.deliveryMinutes !== undefined
              ? `(Cozinha: ${etaInfo.prepMinutes ?? etaInfo.etaMinutes} min + Entrega: ${etaInfo.deliveryMinutes} min)`
              : `(Cozinha: ${etaInfo.prepMinutes ?? etaInfo.etaMinutes} min · Retirada)`}
            {etaInfo.usedDefaultZone && <span className="text-[#78716C]"> · tempo padrão do bairro</span>}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="order-discount-input" className="text-xs font-semibold text-[#5C534E]">
          Desconto no total (R$)
          {isAutoDiscount && <span className="ml-1.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">Auto</span>}
        </label>
        <input
          id="order-discount-input"
          type="text"
          inputMode="decimal"
          readOnly={isAutoDiscount}
          value={discountText}
          onChange={(e) => onChangeDiscount(e.target.value)}
          placeholder="0,00"
          aria-label="Desconto no valor total"
          className={`min-h-[38px] w-28 rounded-xl border px-3 text-right font-mono text-sm font-semibold focus:outline-none ${
            isAutoDiscount
              ? 'border-sky-200 bg-sky-50/70 text-sky-900'
              : 'border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] focus:border-[#B73116] focus:bg-white'
          }`}
        />
      </div>

      <div className="space-y-1 text-sm">
        <div className="flex justify-between text-[#5C534E]">
          <span>Subtotal</span>
          <span className="font-mono tabular-nums">{formatCents(totals.subtotalCents)}</span>
        </div>
        <div className="flex justify-between text-[#5C534E]">
          <span>Taxa de entrega</span>
          <span className="font-mono tabular-nums">{isPickup ? 'Grátis' : formatCents(totals.deliveryFeeCents)}</span>
        </div>
        {totals.discountCents > 0 && (
          <div className="flex justify-between text-[#B73116]">
            <span>Desconto</span>
            <span className="font-mono font-semibold tabular-nums">-{formatCents(totals.discountCents)}</span>
          </div>
        )}
        {totals.discountCents < 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Acréscimo (dif. app)</span>
            <span className="font-mono font-semibold tabular-nums">+{formatCents(Math.abs(totals.discountCents))}</span>
          </div>
        )}
        <div className="flex justify-between pt-1 text-base font-bold text-[#1E1916]">
          <span>Total</span>
          <span className="font-mono tabular-nums">{formatCents(displayTotalCents ?? totals.totalCents)}</span>
        </div>
      </div>
    </div>
  );
}
