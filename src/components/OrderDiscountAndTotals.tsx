import { formatCents } from '@/src/utils/currency';
import type { OrderTotals } from '@/src/utils/orderMath';

interface OrderDiscountAndTotalsProps {
  discountText: string;
  isAutoDiscount?: boolean;
  isPickup: boolean;
  totals: OrderTotals;
  displayTotalCents?: number;
  onChangeDiscount: (value: string) => void;
}

/** Campo de desconto no total (com ajuste automático em apps 99/iFood) e resumo financeiro do pedido. */
export function OrderDiscountAndTotals({
  discountText,
  isAutoDiscount = false,
  isPickup,
  totals,
  displayTotalCents,
  onChangeDiscount,
}: OrderDiscountAndTotalsProps) {
  return (
    <div className="space-y-2 border-t border-[#E6E2DC] pt-3">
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
