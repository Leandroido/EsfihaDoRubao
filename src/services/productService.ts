import { addDoc, collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc, writeBatch, type Unsubscribe } from 'firebase/firestore';
import type { Product, ProductInput } from '@/src/types/catalog';
import { buildCategoryProductCodes, suggestNextProductCode } from '@/src/utils/productCode';
import { buildProductPayload, mapFirestoreDocToProduct } from '@/src/utils/productMapper';
import { db, timestampToIso } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';

const COLLECTION_NAME = 'products';

/** Assina em tempo real os produtos compartilhados da loja. */
export function subscribeProducts(_ownerId: string, onData: (products: Product[]) => void, onError: (error: Error) => void): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((snap) => mapFirestoreDocToProduct(snap.id, snap.data(), timestampToIso));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME); }
      catch (wrapped) { onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped))); }
    },
  );
}

/** Cadastra um novo item no cardápio (simples ou composto). */
export async function createProduct(ownerId: string, input: ProductInput): Promise<string> {
  try {
    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...buildProductPayload(input),
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) { handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME); }
}

/** Atualiza dados de um produto existente. */
export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { ...buildProductPayload(input), updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Gera códigos sequenciais em lote (por categoria) para produtos sem código cadastrado. */
export async function assignMissingProductCodes(products: Product[]): Promise<number> {
  const missing = products.filter((p) => !p.code?.trim());
  if (missing.length === 0) return 0;
  try {
    const reserved: string[] = [];
    const batch = writeBatch(db);
    for (const product of missing) {
      const nextCode = suggestNextProductCode(products, product.category, reserved);
      reserved.push(nextCode);
      batch.update(doc(db, COLLECTION_NAME, product.id), { code: nextCode, updatedAt: serverTimestamp() });
    }
    await batch.commit();
    return missing.length;
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, COLLECTION_NAME); }
}

/** Recadastra os códigos de todos os produtos por centena da categoria (001–099, 100–199, ...). */
export async function recodeProductsByCategory(products: Product[]): Promise<number> {
  const assignments = buildCategoryProductCodes(products);
  if (assignments.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    for (const { id, code } of assignments) {
      batch.update(doc(db, COLLECTION_NAME, id), { code, updatedAt: serverTimestamp() });
    }
    await batch.commit();
    return assignments.length;
  } catch (error) { handleFirestoreError(error, OperationType.UPDATE, COLLECTION_NAME); }
}

/** Ativa ou desativa um produto no cardápio. */
export async function toggleProductActive(id: string, active: boolean): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { active: Boolean(active), updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}

/** Marca ou desmarca um produto como indisponível no momento. */
export async function toggleProductUnavailable(id: string, unavailable: boolean): Promise<void> {
  try { await updateDoc(doc(db, COLLECTION_NAME, id), { unavailable: Boolean(unavailable), updatedAt: serverTimestamp() }); }
  catch (error) { handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${id}`); }
}
