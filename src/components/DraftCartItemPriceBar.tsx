import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import type { OrderItem } from '@/src/types/order';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';

interface DraftCartItemPriceBarProps {
  item: OrderItem;
  isGift: boolean;
  onUpdateUnitPrice?: (productId: string, unitPriceCents: number) => void;
  onToggleGift?: (productId: string) => void;
}

/** Barra de edição rápida de preço unitário e marcação como brinde de um item do carrinho. */
export function DraftCartItemPriceBar({
  item,
  isGift,
  onUpdateUnitPrice,
  onToggleGift,
}: DraftCartItemPriceBarProps) {
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceText, setPriceText] = useState(() => formatCentsToInput(item.unitPriceCents));

  useEffect(() => {
    if (!editingPrice) setPriceText(formatCentsToInput(item.unitPriceCents));
  }, [item.unitPriceCents, editingPrice]);

  const handlePriceChange = (raw: string) => {
    setPriceText(raw);
    const parsed = parseReaisToCents(raw);
    if (parsed !== null && onUpdateUnitPrice) {
      onUpdateUnitPrice(item.productId, parsed);
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-[#5C534E]">
        <span>Valor un. R$</span>
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Valor unitário de ${item.productName}`}
          value={priceText}
          onFocus={() => setEditingPrice(true)}
          onBlur={() => { setEditingPrice(false); setPriceText(formatCentsToInput(item.unitPriceCents)); }}
          onChange={(e) => handlePriceChange(e.target.value)}
          className="min-h-[34px] w-20 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-2 font-mono text-xs font-semibold text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
        />
      </label>
      {onToggleGift && (
        <button
          type="button"
          aria-pressed={isGift}
          aria-label={`Marcar ${item.productName} como brinde`}
          onClick={() => onToggleGift(item.productId)}
          className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
            isGift
              ? 'border-[#B73116] bg-[#FDF2EE] text-[#B73116]'
              : 'border-[#E6E2DC] bg-white text-[#5C534E] hover:bg-[#FAF9F6]'
          }`}
        >
          <Gift className="h-3.5 w-3.5" />
          Brinde
        </button>
      )}
    </div>
  );
}
