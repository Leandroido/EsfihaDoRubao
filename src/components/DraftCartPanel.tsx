import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Clock, Trash2 } from 'lucide-react';
import type { OrderItem } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import { DraftCartItemRow } from './DraftCartItemRow';

interface DraftCartPanelProps {
  items: OrderItem[];
  subtotalCents: number;
  etaMinutes?: number;
  etaPrepMinutes?: number;
  etaDeliveryMinutes?: number;
  etaUsedDefaultZone?: boolean;
  focusRequest: { productId: string; seq: number } | null;
  onIncrement: (item: OrderItem) => void;
  onDecrement: (productId: string) => void;
  onSetQuantity: (productId: string, quantity: number) => void;
  onUpdateUnitPrice?: (productId: string, unitPriceCents: number) => void;
  onToggleGift?: (productId: string) => void;
  onUpdateNotes: (productId: string, notes: string) => void;
  onQtyEnter: () => void;
  onQtyZero: () => void;
  onTabToDelivery: () => void;
  onClear: () => void;
}

/** Lista de itens com quantidade, preço unitário editável e marcação como brinde. */
export function DraftCartPanel(props: DraftCartPanelProps) {
  const { items, subtotalCents, focusRequest } = props;
  const qtyRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const notesRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!focusRequest) return;
    const input = qtyRefs.current[focusRequest.productId];
    if (input) {
      input.focus();
      input.select();
    }
  }, [focusRequest]);

  const handleQtyKeyDown = (event: KeyboardEvent<HTMLInputElement>, item: OrderItem) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      props.onIncrement(item);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      props.onDecrement(item.productId);
      if (item.quantity <= 1) props.onQtyZero();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      props.onQtyEnter();
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      const notesInput = notesRefs.current[item.productId];
      if (notesInput) {
        notesInput.focus();
        notesInput.select();
      } else {
        props.onTabToDelivery();
      }
    }
  };

  const handleNotesKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      props.onQtyEnter();
    }
  };

  return (
    <section className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#1E1916]">
          Itens do pedido{' '}
          <span className="font-mono text-sm font-normal text-[#5C534E]">
            ({items.reduce((sum, item) => sum + item.quantity, 0)})
          </span>
        </h2>
        {items.length > 0 && (
          <button
            type="button"
            onClick={props.onClear}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4] hover:text-[#B73116]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="py-5 text-center text-sm text-[#5C534E]">Selecione produtos do cardápio para montar o pedido.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#F0EEE8]">
          {items.map((item) => (
            <DraftCartItemRow
              key={item.productId}
              item={item}
              inputRef={(el) => { qtyRefs.current[item.productId] = el; }}
              notesInputRef={(el) => { notesRefs.current[item.productId] = el; }}
              onIncrement={props.onIncrement}
              onDecrement={props.onDecrement}
              onSetQuantity={props.onSetQuantity}
              onUpdateUnitPrice={props.onUpdateUnitPrice}
              onToggleGift={props.onToggleGift}
              onUpdateNotes={props.onUpdateNotes}
              onQtyKeyDown={handleQtyKeyDown}
              onNotesKeyDown={handleNotesKeyDown}
            />
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-[#E6E2DC] pt-3 text-sm">
        <span className="font-medium text-[#5C534E]">Subtotal dos itens</span>
        <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(subtotalCents)}</span>
      </div>
      {items.length > 0 && props.etaMinutes !== undefined && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0EEE8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1E1916]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
            <span>
              Previsão total: <strong className="font-mono font-bold tabular-nums">~{props.etaMinutes} min</strong>
            </span>
          </span>
          <span className="text-[11px] text-[#5C534E]">
            {props.etaDeliveryMinutes !== undefined
              ? `(Cozinha: ${props.etaPrepMinutes ?? props.etaMinutes} min + Entrega: ${props.etaDeliveryMinutes} min)`
              : `(Cozinha: ${props.etaPrepMinutes ?? props.etaMinutes} min · Retirada)`}
            {props.etaUsedDefaultZone && <span className="text-[#78716C]"> · tempo padrão do bairro</span>}
          </span>
        </div>
      )}
    </section>
  );
}
