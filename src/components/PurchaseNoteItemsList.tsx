import { Trash2 } from 'lucide-react';
import type { Ingredient, PurchaseNoteItem } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import type { NfeMatchStatus } from '@/src/utils/nfeXmlParser';
import { calculateCostVariationPercent, formatVariationLabel } from '@/src/utils/purchaseNoteFormHelpers';
import { formatConversionNumber } from '@/src/utils/unitConversion';

export interface DraftNoteRow extends PurchaseNoteItem {
  localKey: string;
  priceText: string;
  xmlMatchStatus?: NfeMatchStatus;
  xmlDescription?: string;
}

interface PurchaseNoteItemsListProps {
  rows: DraftNoteRow[];
  ingredients?: Ingredient[];
  onChangePrice: (localKey: string, text: string) => void;
  onRelinkXmlRow?: (localKey: string, ingredientId: string) => void;
  onRemove: (localKey: string) => void;
}

const MATCH_BADGE: Record<NfeMatchStatus, { label: string; cls: string }> = {
  auto: { label: 'Vínculo automático', cls: 'bg-[#ECFDF5] text-[#15803D]' },
  suggested: { label: 'Sugerido', cls: 'bg-[#FEF3C7] text-[#B45309]' },
  unmatched: { label: 'Novo / Sem vínculo', cls: 'bg-[#FDF2EE] text-[#B73116]' },
};

/** Lista editável dos itens da nota com suporte a revisão de vínculos importados via XML NF-e. */
export function PurchaseNoteItemsList({
  rows, ingredients = [], onChangePrice, onRelinkXmlRow, onRemove,
}: PurchaseNoteItemsListProps) {
  if (rows.length === 0) return null;
  const linkableIngredients = ingredients.filter((i) => i.active && !i.isComposite);

  return (
    <ul className="mt-4 divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3">
      {rows.map((row) => {
        const variationPct = calculateCostVariationPercent(row.previousCostCents, row.newCostCents);
        const variationLabel = formatVariationLabel(variationPct);
        const hasPkg = row.packageQuantity !== undefined && row.packageUnit && row.totalPriceCents !== undefined;
        const badge = row.xmlMatchStatus ? MATCH_BADGE[row.xmlMatchStatus] : null;
        return (
          <li key={row.localKey} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-center gap-1.5 font-semibold text-[#1E1916]">
                <span className="truncate">{row.ingredientName}</span>
                {row.brand && <span className="font-normal text-[#5C534E]">· {row.brand}</span>}
                {badge ? (
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>{badge.label}</span>
                ) : row.isNew && (
                  <span className="rounded bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] text-[#B73116]">Novo</span>
                )}
              </p>
              {row.xmlDescription && row.xmlDescription !== row.ingredientName && (
                <p className="truncate text-[11px] text-[#78716C]">XML: {row.xmlDescription}</p>
              )}
              <p className="text-[#5C534E]">
                {row.previousCostCents === null ? `Unidade: ${row.unit}` : `Anterior: ${formatCents(row.previousCostCents)}/${row.unit}`}
                {hasPkg && ` · ${formatConversionNumber(row.packageQuantity!)} ${row.packageUnit} por ${formatCents(row.totalPriceCents!)}`}
                {variationLabel !== null && variationPct !== null && (
                  <span className={`ml-1.5 font-mono font-semibold ${variationPct > 0.04 ? 'text-[#962610]' : variationPct < -0.04 ? 'text-[#15803D]' : 'text-[#5C534E]'}`}>
                    ({variationLabel})
                  </span>
                )}
              </p>
              {row.xmlMatchStatus && onRelinkXmlRow && linkableIngredients.length > 0 && (
                <select
                  value={row.isNew ? '' : row.ingredientId}
                  onChange={(e) => onRelinkXmlRow(row.localKey, e.target.value)}
                  aria-label={`Vincular ingrediente de ${row.xmlDescription ?? row.ingredientName}`}
                  className="min-h-[32px] max-w-full rounded-lg border border-[#E6E2DC] bg-white px-2 text-[11px] text-[#1E1916]"
                >
                  <option value="">Cadastrar como novo ({row.packageUnit ?? row.unit})</option>
                  {linkableIngredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>Vincular a: {ing.name} ({ing.unit})</option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[#5C534E]">/{row.unit}</span>
              <input
                type="text" inputMode="decimal" value={row.priceText}
                onChange={(e) => onChangePrice(row.localKey, e.target.value)}
                aria-label={`Novo preço de ${row.ingredientName}`}
                className="min-h-[36px] w-24 rounded-lg border border-[#E6E2DC] bg-white px-2 font-mono text-xs focus:border-[#B73116] focus:outline-none"
              />
              <button type="button" aria-label={`Remover ${row.ingredientName}`} onClick={() => onRemove(row.localKey)} className="rounded p-1.5 text-[#5C534E] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
