import { collection, doc, documentId, orderBy, query, serverTimestamp, where, writeBatch, type Unsubscribe } from 'firebase/firestore';
import type { Ingredient, IngredientPriceHistoryEntry, PurchaseNote, PurchaseNoteInput, PurchaseNoteItem } from '@/src/types/catalog';
import { mergeSupplierAliases } from '@/src/utils/ingredientMapper';
import { recalculateCompositeIngredients } from '@/src/utils/ingredientMath';
import { extractPurchasePackageMeta, mapFirestoreDocToPriceHistoryEntry, mapFirestoreDocToPurchaseNote, sanitizePurchaseNoteHeader } from '@/src/utils/purchaseNoteMapper';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { subscribeChunkedQuery } from './firestoreLivePagination';
import { fetchAllPaginated } from './firestorePagination';

const NOTES_COLLECTION = 'purchaseNotes';
const HISTORY_COLLECTION = 'ingredientPriceHistory';
const INGREDIENTS_COLLECTION = 'ingredients';

/** Assina as notas de compra cadastradas com carregamento em lotes caso haja muitas notas. */
export function subscribePurchaseNotes(onData: (notes: PurchaseNote[]) => void, onError: (error: Error) => void): Unsubscribe {
  const baseQuery = query(collection(db, NOTES_COLLECTION), orderBy(documentId()));
  return subscribeChunkedQuery(
    NOTES_COLLECTION,
    baseQuery,
    (snap) => mapFirestoreDocToPurchaseNote(snap.id, snap.data(), timestampToIso),
    (notes) => onData([...notes].sort((a, b) => b.noteDate.localeCompare(a.noteDate) || b.createdAt.localeCompare(a.createdAt))),
    onError,
    200,
  );
}

/** Busca todo o histórico de alterações de preço de um ingrediente em lotes paginados. */
export async function fetchIngredientPriceHistory(ingredientId: string): Promise<IngredientPriceHistoryEntry[]> {
  try {
    const baseQuery = query(collection(db, HISTORY_COLLECTION), where('ingredientId', '==', ingredientId));
    const items = await fetchAllPaginated(
      baseQuery,
      (snap) => mapFirestoreDocToPriceHistoryEntry(snap.id, snap.data(), timestampToIso),
      200,
    );
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.noteDate.localeCompare(a.noteDate));
    return items;
  } catch (error) { handleFirestoreError(error, OperationType.LIST, HISTORY_COLLECTION); }
}

/** Grava nota de compra, cria/atualiza ingredientes, atualiza compostos e registra histórico atomicamente. */
export async function savePurchaseNoteBatch(ownerId: string, input: PurchaseNoteInput, allIngredients: Ingredient[]): Promise<string> {
  try {
    const batch = writeBatch(db);
    const noteRef = doc(collection(db, NOTES_COLLECTION));
    const header = sanitizePurchaseNoteHeader(input);
    const updatedCosts = new Map<string, number>();
    const finalItems: PurchaseNoteItem[] = [];

    for (const raw of input.items.slice(0, 60)) {
      const cleanName = sanitizeText(raw.ingredientName, VALIDATION_LIMITS.ingredientNameMax);
      const newCostCents = Math.max(0, Math.trunc(raw.newCostCents));
      const isNew = raw.isNew || !raw.ingredientId;
      const targetId = isNew ? doc(collection(db, INGREDIENTS_COLLECTION)).id : raw.ingredientId;
      const pkgMeta = extractPurchasePackageMeta(raw);
      const existingIng = !isNew ? allIngredients.find((ing) => ing.id === targetId) : undefined;
      const nextAliases = raw.supplierAlias ? mergeSupplierAliases(existingIng?.supplierAliases, raw.supplierAlias) : undefined;
      if (isNew) {
        batch.set(doc(db, INGREDIENTS_COLLECTION, targetId), {
          name: cleanName, unit: raw.unit, costCents: newCostCents, isComposite: false, yieldQuantity: 1, components: [],
          ...(pkgMeta.brand ? { lastBrand: pkgMeta.brand } : {}), ...(nextAliases?.length ? { supplierAliases: nextAliases } : {}),
          active: true, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      } else {
        const patch: Record<string, unknown> = {};
        if (raw.previousCostCents !== newCostCents) { patch.costCents = newCostCents; updatedCosts.set(targetId, newCostCents); }
        if (pkgMeta.brand && pkgMeta.brand !== existingIng?.lastBrand) patch.lastBrand = pkgMeta.brand;
        if (nextAliases && nextAliases.join('\0') !== (existingIng?.supplierAliases ?? []).join('\0')) patch.supplierAliases = nextAliases;
        if (Object.keys(patch).length > 0) batch.update(doc(db, INGREDIENTS_COLLECTION, targetId), { ...patch, updatedAt: serverTimestamp() });
      }
      finalItems.push({ ingredientId: targetId, ingredientName: cleanName, unit: raw.unit, previousCostCents: isNew ? null : raw.previousCostCents, newCostCents, isNew, ...pkgMeta });
      batch.set(doc(collection(db, HISTORY_COLLECTION)), {
        ingredientId: targetId, ingredientName: cleanName, unit: raw.unit,
        previousCostCents: isNew ? null : raw.previousCostCents, newCostCents, ...pkgMeta,
        source: 'nota_compra', noteId: noteRef.id, supplier: header.supplier, noteDate: header.noteDate, ownerId, createdAt: serverTimestamp(),
      });
    }

    if (updatedCosts.size > 0) {
      for (const item of recalculateCompositeIngredients(allIngredients, updatedCosts)) {
        batch.update(doc(db, INGREDIENTS_COLLECTION, item.ingredient.id), { costCents: item.newCostCents, components: item.updatedComponents, updatedAt: serverTimestamp() });
        if (item.newCostCents !== item.ingredient.costCents) {
          batch.set(doc(collection(db, HISTORY_COLLECTION)), {
            ingredientId: item.ingredient.id, ingredientName: item.ingredient.name, unit: item.ingredient.unit,
            previousCostCents: item.ingredient.costCents, newCostCents: item.newCostCents, source: 'nota_compra',
            noteId: noteRef.id, supplier: header.supplier || 'Recálculo de nota', noteDate: header.noteDate, ownerId, createdAt: serverTimestamp(),
          });
        }
      }
    }

    batch.set(noteRef, { ...header, items: finalItems, itemsCount: finalItems.length, ownerId, createdAt: serverTimestamp() });
    await batch.commit();
    return noteRef.id;
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, NOTES_COLLECTION); }
}
