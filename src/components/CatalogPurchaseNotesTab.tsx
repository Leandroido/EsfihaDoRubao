import { useListPagination } from '@/src/hooks/useListPagination';
import type { Ingredient, MeasurementUnit, PurchaseNote, PurchaseNoteInput, UnitConversion } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';
import { formatConversionNumber } from '@/src/utils/unitConversion';
import { ListPaginationFooter } from './ListPaginationFooter';
import { PurchaseNoteForm } from './PurchaseNoteForm';

interface CatalogPurchaseNotesTabProps {
  ingredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  conversions?: UnitConversion[];
  notes: PurchaseNote[];
  loadingNotes: boolean;
  notesError: string | null;
  onSaveNote: (input: PurchaseNoteInput) => Promise<string | null>;
}

/** Aba de notas de compra com formulário em lote e histórico recente de lançamentos. */
export function CatalogPurchaseNotesTab({
  ingredients,
  measurementUnits = [],
  conversions = [],
  notes,
  loadingNotes,
  notesError,
  onSaveNote,
}: CatalogPurchaseNotesTabProps) {
  const pagination = useListPagination(notes, notes.length, 30);
  return (
    <div className="space-y-4">
      <PurchaseNoteForm
        ingredients={ingredients} measurementUnits={measurementUnits}
        conversions={conversions} existingNotes={notes} onSave={onSaveNote}
      />

      <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
        <h3 className="text-base font-bold text-[#1E1916]">Notas lançadas</h3>
        {loadingNotes && <p className="py-6 text-center text-sm text-[#5C534E]">Carregando notas...</p>}
        {!loadingNotes && notesError && <p role="alert" className="mt-3 rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{notesError}</p>}
        {!loadingNotes && !notesError && notes.length === 0 && (
          <p className="py-8 text-center text-sm text-[#5C534E]">Nenhuma nota de compra registrada ainda.</p>
        )}
        {!loadingNotes && notes.length > 0 && (
          <>
            <ul className="mt-3 divide-y divide-[#F0EEE8]">
              {pagination.visibleItems.map((note) => (
                <li key={note.id} className="py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#1E1916]">
                      {formatDateBr(note.noteDate)} · {note.supplier || 'Sem fornecedor'}
                    </p>
                    <span className="font-mono text-[#5C534E]">{note.itemsCount} {note.itemsCount === 1 ? 'item' : 'itens'}</span>
                  </div>
                  {note.notes && <p className="mt-0.5 text-[#5C534E]">{note.notes}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {note.items.map((item, idx) => (
                      <span key={`${note.id}-${item.ingredientId}-${idx}`} className="rounded-md border border-[#E6E2DC] bg-[#FAF9F6] px-2 py-0.5 font-mono text-[11px] text-[#44403C]">
                        {item.ingredientName}
                        {item.brand ? ` (${item.brand})` : ''}:{' '}
                        {item.packageQuantity && item.packageUnit && item.totalPriceCents !== undefined
                          ? `${formatConversionNumber(item.packageQuantity)} ${item.packageUnit} · `
                          : ''}
                        {formatCents(item.newCostCents)}/{item.unit}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
            <ListPaginationFooter
              shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
              pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
            />
          </>
        )}
      </div>
    </div>
  );
}
