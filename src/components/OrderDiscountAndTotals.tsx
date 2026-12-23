import { formatCents } from '@/src/utils/currency';
import type { OrderTotals } from '@/src/utils/orderMath';

interface OrderDiscountAndTotalsProps {
  discountText: string;
  isPickup: boolean;
  totals: OrderTotals;
  onChangeDiscount: (value: string) => void;
}

/** Campo de desconto no total e resumo financeiro do pedido. */
export function OrderDiscountAndTotals({
  discountText,
  isPickup,
  totals,
  onChangeDiscount,
}: OrderDiscountAndTotalsProps) {
  return (
    <div className="space-y-2 border-t border-[#E6E2DC] pt-3">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="order-discount-input" className="text-xs font-semibold text-[#5C534E]">
          Desconto no total (R$)
        </label>
        <input
          id="order-discount-input"
          type="text"
          inputMode="decimal"
          value={discountText}
          onChange={(e) => onChangeDiscount(e.target.value)}
          placeholder="0,00"
          aria-label="Desconto no valor total"
          className="min-h-[38px] w-28 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-right font-mono text-sm font-semibold text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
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
        <div className="flex justify-between pt-1 text-base font-bold text-[#1E1916]">
          <span>Total</span>
          <span className="font-mono tabular-nums">{formatCents(totals.totalCents)}</span>
        </div>
      </div>
    </div>
  );
}
