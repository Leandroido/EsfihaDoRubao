import { useState } from 'react';
import { ClipboardPaste, Upload } from 'lucide-react';
import { usePurchaseNoteDraft } from '@/src/hooks/usePurchaseNoteDraft';
import type { Ingredient, MeasurementUnit, PurchaseNote, PurchaseNoteInput, UnitConversion } from '@/src/types/catalog';
import { IngredientSearchInput } from './IngredientSearchInput';
import { PasteReceiptModal } from './PasteReceiptModal';
import { PurchaseNoteItemsList } from './PurchaseNoteItemsList';
import { PurchaseNoteLineInputs } from './PurchaseNoteLineInputs';

interface PurchaseNoteFormProps {
  ingredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  conversions?: UnitConversion[];
  existingNotes?: PurchaseNote[];
  onSave: (input: PurchaseNoteInput) => Promise<string | null>;
}

/** Formulário de lançamento de nota de compra com busca dinâmica, embalagem e importação XML NF-e / texto de cupom. */
export function PurchaseNoteForm({
  ingredients, measurementUnits = [], conversions = [], existingNotes = [], onSave,
}: PurchaseNoteFormProps) {
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const draft = usePurchaseNoteDraft({ ingredients, conversions, existingNotes, onSave });

  return (
    <form onSubmit={(e) => void draft.handleSubmit(e)} className="rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#1E1916]">Lançar nota de compra</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:border-[#B73116] hover:text-[#B73116]"
          >
            <ClipboardPaste className="h-3.5 w-3.5 text-[#B73116]" />
            <span>Colar Texto Cupom</span>
          </button>
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:border-[#B73116] hover:text-[#B73116]">
            <Upload className="h-3.5 w-3.5 text-[#B73116]" />
            <span>Importar XML NF-e</span>
            <input
              type="file"
              accept=".xml"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                void draft.handleImportXml(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Data da nota</label>
          <input type="date" required value={draft.noteDate} onChange={(e) => draft.setNoteDate(e.target.value)} className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Fornecedor</label>
          <input type="text" maxLength={80} value={draft.supplier} onChange={(e) => draft.setSupplier(e.target.value)} placeholder="Ex.: Atacadão, Açougue..." className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Observações</label>
          <input type="text" maxLength={200} value={draft.notes} onChange={(e) => draft.setNotes(e.target.value)} placeholder="NF ou detalhe da compra" className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
      </div>

      <div className="mt-3">
        <IngredientSearchInput
          ingredients={ingredients} excludedIds={draft.excludedIds} measurementUnits={measurementUnits}
          selected={draft.selected} onSelect={draft.handleSelectIngredient}
        />
        {draft.selected && (
          <PurchaseNoteLineInputs
            selected={draft.selected} brand={draft.brand} brandSuggestions={draft.brandSuggestions}
            quantityText={draft.quantityText} packageUnit={draft.packageUnit} totalPriceText={draft.totalPriceText}
            measurementUnits={measurementUnits} conversions={conversions}
            onChangeBrand={draft.setBrand} onChangeQuantity={draft.setQuantityText}
            onChangePackageUnit={draft.setPackageUnit} onChangeTotalPrice={draft.setTotalPriceText} onAdd={draft.handleAddLine}
          />
        )}
      </div>

      <PurchaseNoteItemsList
        rows={draft.rows} ingredients={ingredients} onChangePrice={draft.handleRowPriceChange}
        onRelinkXmlRow={draft.handleRelinkXmlRow} onRemove={(key) => draft.setRows((prev) => prev.filter((r) => r.localKey !== key))}
      />

      {draft.error && <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{draft.error}</p>}
      {draft.successMessage && <p role="status" className="mt-3 rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#15803D]">{draft.successMessage}</p>}

      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={draft.saving} className="min-h-[42px] rounded-xl bg-[#B73116] px-4 text-xs font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
          {draft.saving ? 'Salvando nota...' : 'Salvar nota e atualizar preços'}
        </button>
      </div>

      {pasteModalOpen && (
        <PasteReceiptModal
          onClose={() => setPasteModalOpen(false)}
          onProcess={draft.handleImportReceiptText}
        />
      )}
    </form>
  );
}
