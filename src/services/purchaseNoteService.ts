import { collection, doc, getDocs, limit, onSnapshot, query, serverTimestamp, where, writeBatch, type Unsubscribe } from 'firebase/firestore';
import type { Ingredient, IngredientPriceHistoryEntry, PurchaseNote, PurchaseNoteInput, PurchaseNoteItem } from '@/src/types/catalog';
import { recalculateCompositeIngredients } from '@/src/utils/ingredientMath';
import { mapFirestoreDocToPriceHistoryEntry, mapFirestoreDocToPurchaseNote, sanitizePurchaseNoteHeader } from '@/src/utils/purchaseNoteMapper';
import { sanitizeText, VALIDATION_LIMITS } from '@/src/utils/validation';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const NOTES_COLLECTION = 'purchaseNotes';
const HISTORY_COLLECTION = 'ingredientPriceHistory';
const INGREDIENTS_COLLECTION = 'ingredients';

/** Assina as últimas notas de compra cadastradas para consulta rápida na tela. */
export function subscribePurchaseNotes(onData: (notes: PurchaseNote[]) => void, onError: (error: Error) => void): Unsubscribe {
  const q = query(collection(db, NOTES_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const notes = snapshot.docs.map((snap) => mapFirestoreDocToPurchaseNote(snap.id, snap.data(), timestampToIso));
      notes.sort((a, b) => b.noteDate.localeCompare(a.noteDate) || b.createdAt.localeCompare(a.createdAt));
      onData(notes);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, NOTES_COLLECTION); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Busca o histórico de alterações de preço de um ingrediente específico. */
export async function fetchIngredientPriceHistory(ingredientId: string): Promise<IngredientPriceHistoryEntry[]> {
  try {
    const q = query(collection(db, HISTORY_COLLECTION), where('ingredientId', '==', ingredientId), limit(50));
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((snap) => mapFirestoreDocToPriceHistoryEntry(snap.id, snap.data(), timestampToIso));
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
      if (isNew) {
        batch.set(doc(db, INGREDIENTS_COLLECTION, targetId), {
          name: cleanName, unit: raw.unit, costCents: newCostCents, isComposite: false, yieldQuantity: 1,
          components: [], active: true, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      } else if (raw.previousCostCents !== newCostCents) {
        batch.update(doc(db, INGREDIENTS_COLLECTION, targetId), { costCents: newCostCents, updatedAt: serverTimestamp() });
        updatedCosts.set(targetId, newCostCents);
      }
      finalItems.push({ ingredientId: targetId, ingredientName: cleanName, unit: raw.unit, previousCostCents: isNew ? null : raw.previousCostCents, newCostCents, isNew });
      batch.set(doc(collection(db, HISTORY_COLLECTION)), {
        ingredientId: targetId, ingredientName: cleanName, unit: raw.unit,
        previousCostCents: isNew ? null : raw.previousCostCents, newCostCents,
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
