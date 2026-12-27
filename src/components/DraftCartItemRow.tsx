import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { OrderItem } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { calculateItemSubtotalCents } from '@/src/utils/orderMath';
import { DraftCartItemPriceBar } from './DraftCartItemPriceBar';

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
  const [qtyText, setQtyText] = useState(() => String(item.quantity));
  const selectOnMouseUpRef = useRef(false);

  useEffect(() => {
    setQtyText(String(item.quantity));
  }, [item.quantity]);

  const handleQtyChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    setQtyText(digits);
    if (!digits) return;
    const parsed = Number.parseInt(digits, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      props.onSetQuantity(item.productId, Math.min(999, parsed));
    }
  };

  const handleQtyBlur = () => {
    const parsed = Number.parseInt(qtyText, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      const clamped = Math.min(999, parsed);
      if (clamped !== item.quantity) props.onSetQuantity(item.productId, clamped);
      setQtyText(String(clamped));
    } else {
      setQtyText(String(item.quantity));
    }
  };

  const handleQtyKeyDownInternal = (event: KeyboardEvent<HTMLInputElement>) => {
    if (
      event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !/^[0-9]$/.test(event.key)
    ) {
      event.preventDefault();
      return;
    }
    props.onQtyKeyDown(event, item);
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
            ref={inputRef} type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3}
            aria-label={`Quantidade de ${item.productName}`}
            value={qtyText}
            onFocus={(e) => { e.currentTarget.select(); selectOnMouseUpRef.current = true; }}
            onMouseUp={(e) => {
              if (selectOnMouseUpRef.current) { e.preventDefault(); selectOnMouseUpRef.current = false; }
            }}
            onClick={(e) => e.currentTarget.select()}
            onBlur={handleQtyBlur}
            onChange={(e) => handleQtyChange(e.target.value)}
            onKeyDown={handleQtyKeyDownInternal}
            className="h-10 w-14 rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] text-center font-mono text-sm font-bold text-[#1E1916] tabular-nums focus:border-[#B73116] focus:bg-white focus:outline-none"
          />
          <button type="button" aria-label={`Aumentar ${item.productName}`} onClick={() => props.onIncrement(item)} className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E2DC] bg-white text-[#1E1916]">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <DraftCartItemPriceBar
        item={item}
        isGift={isGift}
        onUpdateUnitPrice={props.onUpdateUnitPrice}
        onToggleGift={props.onToggleGift}
      />

      <input
        ref={props.notesInputRef} type="text" maxLength={120}
        value={item.notes}
        onChange={(e) => props.onUpdateNotes(item.productId, e.target.value)}
        onKeyDown={(e) => props.onNotesKeyDown?.(e)}
        placeholder="Observação do item (ex.: sem cebola)"
        className="mt-2 min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
      />
    </li>
  );
}
