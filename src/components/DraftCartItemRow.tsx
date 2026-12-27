import { useEffect, useState, type KeyboardEvent } from 'react';
import { Gift, Minus, Plus } from 'lucide-react';
import type { OrderItem } from '@/src/types/order';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { calculateItemSubtotalCents } from '@/src/utils/orderMath';

interface DraftCartItemRowProps {
  item: OrderItem;
  inputRef: (el: HTMLInputElement | null) => void;
  notesInputRef?: (el: HTMLInputElement | null) => void;
  onIncrement: (item: OrderItem) => void;
  onDecrement: (productId: string) => void;
  onSetQuantity: (productId: string, quantity: number) => void;
  onUpdateUnitPrice?: (productId: string, unitPriceCents: number) => void;
  onToggleGift?: (productId: string) => void;
  onUpdateNotes: (productId: string, notes: string) => void;
  onQtyKeyDown: (event: KeyboardEvent<HTMLInputElement>, item: OrderItem) => void;
  onNotesKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** Linha editável de item do carrinho com quantidade, preço unitário, marcação de brinde e observação. */
export function DraftCartItemRow(props: DraftCartItemRowProps) {
  const { item, inputRef } = props;
  const isGift = Boolean(item.isGift || item.unitPriceCents === 0);
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceText, setPriceText] = useState(() => formatCentsToInput(item.unitPriceCents));

  useEffect(() => {
    if (!editingPrice) setPriceText(formatCentsToInput(item.unitPriceCents));
  }, [item.unitPriceCents, editingPrice]);

  const handleQtyChange = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > 0) props.onSetQuantity(item.productId, parsed);
  };

  const handlePriceChange = (raw: string) => {
    setPriceText(raw);
    const parsed = parseReaisToCents(raw);
    if (parsed !== null && props.onUpdateUnitPrice) {
      props.onUpdateUnitPrice(item.productId, parsed);
    }
  };

  return (
    <li className="py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-[#1E1916]">{item.productName}</p>
            {isGift && (
              <span className="rounded-md bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B73116]">
                Brinde
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-[#5C534E] tabular-nums">
            Total item: {formatCents(calculateItemSubtotalCents(item))}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" aria-label={`Diminuir ${item.productName}`} onClick={() => props.onDecrement(item.productId)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#1E1916]">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <input
            ref={inputRef}
            type="number"
            min={1}
            max={999}
            inputMode="numeric"
            aria-label={`Quantidade de ${item.productName}`}
            value={item.quantity}
            onChange={(e) => handleQtyChange(e.target.value)}
            onKeyDown={(e) => props.onQtyKeyDown(e, item)}
            className="h-10 w-14 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] text-center font-mono text-sm font-bold text-[#1E1916] tabular-nums focus:border-[#B73116] focus:bg-white focus:outline-none"
          />
          <button type="button" aria-label={`Aumentar ${item.productName}`} onClick={() => props.onIncrement(item)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#1E1916]">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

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
        {props.onToggleGift && (
          <button
            type="button"
            aria-pressed={isGift}
            aria-label={`Marcar ${item.productName} como brinde`}
            onClick={() => props.onToggleGift?.(item.productId)}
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

      <input
        ref={props.notesInputRef}
        type="text"
        maxLength={120}
        value={item.notes}
        onChange={(e) => props.onUpdateNotes(item.productId, e.target.value)}
        onKeyDown={(e) => props.onNotesKeyDown?.(e)}
        placeholder="Observação do item (ex.: sem cebola)"
        className="mt-2 min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
      />
    </li>
  );
}
