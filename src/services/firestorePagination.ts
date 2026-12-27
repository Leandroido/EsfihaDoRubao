import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { db } from './firebaseConfig';

export const DEFAULT_FIRESTORE_PAGE_SIZE = 500;

export interface PaginatedSliceResult<T> {
  items: T[];
  cursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
}

/**
 * Carrega todos os documentos de uma query em lotes sucessivos com cursor (startAfter),
 * evitando truncamento em coleções ou consultas grandes.
 */
export async function fetchAllPaginated<T>(
  baseQuery: Query,
  mapDoc: (snap: QueryDocumentSnapshot) => T,
  pageSize = DEFAULT_FIRESTORE_PAGE_SIZE,
): Promise<T[]> {
  const safeSize = Math.max(1, Math.trunc(pageSize));
  const items: T[] = [];
  let cursor: QueryDocumentSnapshot | null = null;

  while (true) {
    const pagedQuery: Query = cursor
      ? query(baseQuery, startAfter(cursor), limit(safeSize))
      : query(baseQuery, limit(safeSize));
    const snapshot: QuerySnapshot = await getDocs(pagedQuery);
    if (snapshot.docs.length === 0) break;

    for (const snap of snapshot.docs) {
      items.push(mapDoc(snap));
    }

    const lastDoc: QueryDocumentSnapshot = snapshot.docs[snapshot.docs.length - 1];
    if (snapshot.docs.length < safeSize || lastDoc === cursor) break;
    cursor = lastDoc;
  }

  return items;
}

/**
 * Carrega uma coleção inteira do Firestore por partes ordenadas pelo ID do documento,
 * sem impor teto máximo de registros.
 */
export async function fetchAllCollectionDocs<T>(
  collectionName: string,
  mapDoc: (snap: QueryDocumentSnapshot) => T,
  pageSize = DEFAULT_FIRESTORE_PAGE_SIZE,
): Promise<T[]> {
  const baseQuery = query(collection(db, collectionName), orderBy(documentId()));
  return fetchAllPaginated(baseQuery, mapDoc, pageSize);
}

/**
 * Busca apenas uma página incremental de uma query com cursor para carregamento sob demanda.
 */
export async function fetchPaginatedSlice<T>(
  baseQuery: Query,
  mapDoc: (snap: QueryDocumentSnapshot) => T,
  cursor: QueryDocumentSnapshot | null = null,
  pageSize = DEFAULT_FIRESTORE_PAGE_SIZE,
): Promise<PaginatedSliceResult<T>> {
  const safeSize = Math.max(1, Math.trunc(pageSize));
  const pagedQuery = cursor
    ? query(baseQuery, startAfter(cursor), limit(safeSize + 1))
    : query(baseQuery, limit(safeSize + 1));
  const snapshot = await getDocs(pagedQuery);
  const hasMore = snapshot.docs.length > safeSize;
  const pageDocs = hasMore ? snapshot.docs.slice(0, safeSize) : snapshot.docs;
  return {
    items: pageDocs.map(mapDoc),
    cursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : cursor,
    hasMore,
  };
}
