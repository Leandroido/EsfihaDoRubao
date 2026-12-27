import {
  limit,
  onSnapshot,
  query,
  startAfter,
  type Query,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './firestoreError';
import { DEFAULT_FIRESTORE_PAGE_SIZE, fetchAllPaginated } from './firestorePagination';

/**
 * Assina em tempo real o primeiro lote de uma consulta e carrega os lotes restantes
 * sob demanda via cursor (startAfter) caso a coleção ultrapasse o tamanho da página.
 */
export function subscribeChunkedQuery<T>(
  collectionName: string,
  baseQuery: Query,
  mapDoc: (snap: QueryDocumentSnapshot) => T,
  onData: (items: T[]) => void,
  onError: (error: Error) => void,
  pageSize = DEFAULT_FIRESTORE_PAGE_SIZE,
): Unsubscribe {
  let active = true;
  let seq = 0;

  const unsubscribe = onSnapshot(
    query(baseQuery, limit(pageSize)),
    (snapshot) => {
      const currentSeq = ++seq;
      const firstItems = snapshot.docs.map(mapDoc);
      if (snapshot.docs.length < pageSize) {
        if (active) onData(firstItems);
        return;
      }

      const lastDoc = snapshot.docs[snapshot.docs.length - 1];
      void fetchAllPaginated(query(baseQuery, startAfter(lastDoc)), mapDoc, pageSize)
        .then((restItems) => {
          if (active && currentSeq === seq) {
            onData([...firstItems, ...restItems]);
          }
        })
        .catch((error) => {
          try { handleFirestoreError(error, OperationType.LIST, collectionName); }
          catch (wrapped) {
            if (active) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        });
    },
    (error) => {
      try { handleFirestoreError(error, OperationType.LIST, collectionName); }
      catch (wrapped) {
        if (active) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );

  return () => {
    active = false;
    unsubscribe();
  };
}
