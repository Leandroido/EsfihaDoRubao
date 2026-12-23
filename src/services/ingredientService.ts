import { collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, writeBatch, type Unsubscribe } from 'firebase/firestore';
import type { Ingredient, IngredientInput } from '@/src/types/catalog';
import { getLocalDateIso } from '@/src/utils/date';
import { buildIngredientPayload, mapFirestoreDocToIngredient } from '@/src/utils/ingredientMapper';
import { recalculateCompositeIngredients } from '@/src/utils/ingredientMath';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'ingredients';
const HISTORY_COLLECTION = 'ingredientPriceHistory';

/** Opções para registrar histórico e atualizar insumos compostos ao editar ingrediente. */
export interface UpdateIngredientOptions {
  ownerId?: string;
  previousCostCents?: number;
  allIngredients?: Ingredient[];
}

/** Assina em tempo real os ingredientes compartilhados da loja. */
export function subscribeIngredients(onData: (ingredients: Ingredient[]) => void, onError: (error: Error) => void): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToIngredient(snap.id, snap.data(), timestampToIso));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Cadastra ingrediente simples ou composto e registra o preço inicial no histórico. */
export async function createIngredient(ownerId: string, input: IngredientInput): Promise<string> {
  try {
    const batch = writeBatch(db);
    const ingRef = doc(collection(db, COLLECTION_NAME));
    const payload = buildIngredientPayload(input);
    batch.set(ingRef, { ...payload, ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    batch.set(doc(collection(db, HISTORY_COLLECTION)), {
      ingredientId: ingRef.id, ingredientName: payload.name, unit: payload.unit,
      previousCostCents: null, newCostCents: payload.costCents, source: 'manual',
      noteId: null, supplier: '', noteDate: getLocalDateIso(), ownerId, createdAt: serverTimestamp(),
    });
    await batch.commit();
    return ingRef.id;
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME); }
}

/** Atualiza dados e preço de um ingrediente, gravando histórico e recalculando compostos afetados. */
export async function updateIngredient(id: string, input: IngredientInput, options?: UpdateIngredientOptions): Promise<void> {
  try {
    const batch = writeBatch(db);
    const payload = buildIngredientPayload(input);
    batch.update(doc(db, COLLECTION_NAME, id), { ...payload, updatedAt: serverTimestamp() });
    const costChanged = options?.previousCostCents !== undefined && options.previousCostCents !== payload.costCents;
    if (options?.ownerId && costChanged) {
      batch.set(doc(collection(db, HISTORY_COLLECTION)), {
        ingredientId: id, ingredientName: payload.name, unit: payload.unit,
        previousCostCents: options.previousCostCents!, newCostCents: payload.costCents, source: 'manual',
        noteId: null, supplier: '', noteDate: getLocalDateIso(), ownerId: options.ownerId, createdAt: serverTimestamp(),
      });
    }
    if (options?.ownerId && costChanged && !payload.isComposite && options.allIngredients) {
      for (const item of recalculateCompositeIngredients(options.allIngredients, new Map([[id, payload.costCents]]))) {
        if (item.ingredient.id === id) continue;
        batch.update(doc(db, COLLECTION_NAME, item.ingredient.id), { costCents: item.newCostCents, components: item.updatedComponents, updatedAt: serverTimestamp() });
        if (item.newCostCents !== item.ingredient.costCents) {
          batch.set(doc(collection(db, HISTORY_COLLECTION)), {
            ingredientId: item.ingredient.id, ingredientName: item.ingredient.name, unit: item.ingredient.unit,
            previousCostCents: item.ingredient.costCents, newCostCents: item.newCostCents, source: 'manual',
            noteId: null, supplier: 'Recálculo automático', noteDate: getLocalDateIso(), ownerId: options.ownerId, createdAt: serverTimestamp(),
          });
        }
      }
    }
    await batch.commit();
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Ativa ou desativa um ingrediente no cadastro. */
export async function toggleIngredientActive(id: string, active: boolean): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { active, updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}
