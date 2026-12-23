import { Trash2 } from 'lucide-react';
import type { PurchaseNoteItem } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';

export interface DraftNoteRow extends PurchaseNoteItem {
  localKey: string;
  priceText: string;
}

interface PurchaseNoteItemsListProps {
  rows: DraftNoteRow[];
  onChangePrice: (localKey: string, text: string) => void;
  onRemove: (localKey: string) => void;
}

/** Lista editável dos itens adicionados ao lançamento de nota de compra. */
export function PurchaseNoteItemsList({ rows, onChangePrice, onRemove }: PurchaseNoteItemsListProps) {
  if (rows.length === 0) return null;

  return (
    <ul className="mt-4 divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3">
      {rows.map((row) => (
        <li key={row.localKey} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-[#1E1916]">
              {row.ingredientName}{' '}
              {row.isNew && <span className="ml-1 rounded bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] text-[#B73116]">Novo</span>}
            </p>
            <p className="text-[#5C534E]">
              {row.previousCostCents === null ? `Unidade: ${row.unit}` : `Anterior: ${formatCents(row.previousCostCents)}/${row.unit}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={row.priceText}
              onChange={(e) => onChangePrice(row.localKey, e.target.value)}
              aria-label={`Novo preço de ${row.ingredientName}`}
              className="min-h-[36px] w-24 rounded-lg border border-[#E6E2DC] bg-white px-2 font-mono text-xs focus:border-[#B73116] focus:outline-none"
            />
            <button
              type="button"
              aria-label={`Remover ${row.ingredientName}`}
              onClick={() => onRemove(row.localKey)}
              className="rounded p-1.5 text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
