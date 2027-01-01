import { useId, useMemo, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import { formatCents, parseReaisToCents } from '@/src/utils/currency';
import {
  calculateCostVariationPercent,
  formatVariationLabel,
  mergeWithDefaultConversions,
  type SelectedNoteIngredient,
} from '@/src/utils/purchaseNoteFormHelpers';
import { calculateNormalizedUnitCostCents } from '@/src/utils/purchaseNoteValidation';
import { getAvailableUnitOptions, parsePositiveFactor } from '@/src/utils/unitConversion';

interface PurchaseNoteLineInputsProps {
  selected: SelectedNoteIngredient;
  brand: string;
  brandSuggestions: string[];
  quantityText: string;
  packageUnit: string;
  totalPriceText: string;
  measurementUnits: MeasurementUnit[];
  conversions: UnitConversion[];
  onChangeBrand: (value: string) => void;
  onChangeQuantity: (value: string) => void;
  onChangePackageUnit: (value: string) => void;
  onChangeTotalPrice: (value: string) => void;
  onAdd: () => void;
}

/** Campos de marca, embalagem, preço total e prévia instantânea do custo unitário normalizado. */
export function PurchaseNoteLineInputs({
  selected, brand, brandSuggestions, quantityText, packageUnit, totalPriceText,
  measurementUnits, conversions, onChangeBrand, onChangeQuantity, onChangePackageUnit, onChangeTotalPrice, onAdd,
}: PurchaseNoteLineInputsProps) {
  const datalistId = useId();
  const unitOptions = useMemo(() => getAvailableUnitOptions(measurementUnits), [measurementUnits]);
  const effectiveConversions = useMemo(() => mergeWithDefaultConversions(conversions), [conversions]);

  const parsedQty = parsePositiveFactor(quantityText);
  const parsedTotalCents = parseReaisToCents(totalPriceText);
  const calculatedUnitCostCents = parsedQty !== null && parsedTotalCents !== null
    ? calculateNormalizedUnitCostCents({
      totalPriceCents: parsedTotalCents, packageQuantity: parsedQty,
      packageUnit, baseUnit: selected.unit, conversions: effectiveConversions,
    })
    : null;

  const missingConversion = parsedQty !== null && parsedTotalCents !== null && calculatedUnitCostCents === null
    && packageUnit.toLowerCase() !== selected.unit.toLowerCase();
  const variationPct = calculatedUnitCostCents !== null
    ? calculateCostVariationPercent(selected.previousCostCents, calculatedUnitCostCents) : null;
  const variationLabel = formatVariationLabel(variationPct);

  const handlePriceKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    onAdd();
  };

  return (
    <div className="mt-2.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="grid gap-2 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label className="mb-1 block text-[11px] font-semibold text-[#5C534E]">Marca (opcional)</label>
          <input
            type="text" list={datalistId} maxLength={60} value={brand} onChange={(e) => onChangeBrand(e.target.value)}
            placeholder={brandSuggestions[0] ? `Ex.: ${brandSuggestions[0]}` : 'Ex.: Scala, Sadia...'}
            aria-label="Marca do ingrediente na nota"
            className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-white px-2.5 text-xs focus:border-[#B73116] focus:outline-none"
          />
          <datalist id={datalistId}>{brandSuggestions.map((b) => <option key={b} value={b} />)}</datalist>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-[#5C534E]">Quantidade</label>
          <input
            type="text" inputMode="decimal" value={quantityText} onChange={(e) => onChangeQuantity(e.target.value)}
            placeholder="1" aria-label="Quantidade da embalagem"
            className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-[#5C534E]">Unidade</label>
          <select
            value={packageUnit} onChange={(e) => onChangePackageUnit(e.target.value)} aria-label="Unidade da embalagem"
            className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-white px-2 text-xs focus:border-[#B73116] focus:outline-none"
          >
            {unitOptions.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold text-[#5C534E]">Preço total R$</label>
          <input
            type="text" inputMode="decimal" value={totalPriceText} onChange={(e) => onChangeTotalPrice(e.target.value)}
            onKeyDown={handlePriceKeyDown} placeholder="0,00" aria-label="Preço total pago na nota"
            className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs focus:border-[#B73116] focus:outline-none"
          />
        </div>

        <div className="flex items-end sm:col-span-2">
          <button type="button" onClick={onAdd} className="inline-flex min-h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-[#1E1916] px-3 text-xs font-semibold text-white hover:bg-[#44403C]">
            <Plus className="h-3.5 w-3.5" />
            Incluir
          </button>
        </div>
      </div>

      {brandSuggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[#78716C]">Marcas anteriores:</span>
          {brandSuggestions.slice(0, 4).map((suggested) => (
            <button key={suggested} type="button" onClick={() => onChangeBrand(suggested)} className="rounded-md border border-[#E6E2DC] bg-white px-2 py-0.5 font-medium text-[#44403C] hover:border-[#B73116] hover:text-[#B73116]">
              {suggested}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        {calculatedUnitCostCents !== null ? (
          <p className="font-medium text-[#1E1916]">
            Custo unitário: <strong className="font-mono">{formatCents(calculatedUnitCostCents)} / {selected.unit}</strong>
            {variationLabel !== null && variationPct !== null && (
              <span className={`ml-2 font-mono font-semibold ${variationPct > 0.04 ? 'text-[#962610]' : variationPct < -0.04 ? 'text-[#15803D]' : 'text-[#5C534E]'}`}>
                ({variationLabel})
              </span>
            )}
          </p>
        ) : missingConversion ? (
          <p role="alert" className="font-medium text-[#962610]">
            Sem regra de conversão de {packageUnit} para {selected.unit}. Cadastre em Unidades.
          </p>
        ) : (
          <p className="text-[#78716C]">Informe quantidade e preço total para calcular o custo em {selected.unit}.</p>
        )}
      </div>
    </div>
  );
}
