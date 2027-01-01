import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { PackagingRule, PackagingRuleInput } from '@/src/types/packaging';
import { buildPackagingRulePayload, mapFirestoreDocToPackagingRule, validatePackagingRuleInput } from '@/src/utils/packagingMapper';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { fetchAllCollectionDocs } from './firestorePagination';

const COLLECTION = 'packagingRules';

function sortRules(rules: PackagingRule[]): PackagingRule[] {
  return [...rules].sort(
    (a, b) => a.category.localeCompare(b.category) || a.maxUnits - b.maxUnits || a.name.localeCompare(b.name),
  );
}

/** Observa em tempo real todas as regras de embalagem em `/packagingRules`. */
export function subscribePackagingRules(
  onChange: (rules: PackagingRule[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(db, COLLECTION),
    (snap) => onChange(sortRules(snap.docs.map((d) => mapFirestoreDocToPackagingRule(d.id, d.data() as Record<string, unknown>)))),
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION);
      } catch (err) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    },
  );
}

/** Carrega todas as regras de embalagem de forma paginada e ordenada. */
export async function listPackagingRules(): Promise<PackagingRule[]> {
  try {
    const docs = await fetchAllCollectionDocs(COLLECTION, (d) =>
      mapFirestoreDocToPackagingRule(d.id, d.data() as Record<string, unknown>),
    );
    return sortRules(docs);
  } catch (error) {
    return handleFirestoreError(error, OperationType.LIST, COLLECTION);
  }
}

/** Cria uma nova regra de embalagem em `/packagingRules` após validação. */
export async function createPackagingRule(input: PackagingRuleInput, ownerId: string): Promise<string> {
  const err = validatePackagingRuleInput(input);
  if (err) throw new Error(err);
  try {
    const payload = buildPackagingRulePayload(input, ownerId);
    const ref = await addDoc(collection(db, COLLECTION), { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    return ref.id;
  } catch (error) {
    return handleFirestoreError(error, OperationType.CREATE, COLLECTION);
  }
}

/** Atualiza uma regra de embalagem existente preservando `ownerId` e `createdAt` imutáveis. */
export async function updatePackagingRule(ruleId: string, input: PackagingRuleInput): Promise<void> {
  const err = validatePackagingRuleInput(input);
  if (err) throw new Error(err);
  try {
    const { category, name, maxUnits, unitCostCents, ingredientId, active } = buildPackagingRulePayload(input, '');
    await updateDoc(doc(db, COLLECTION, ruleId), {
      category, name, maxUnits, unitCostCents, ingredientId, active, updatedAt: serverTimestamp(),
    });
  } catch (error) {
    return handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION}/${ruleId}`);
  }
}

/** Ativa ou desativa rapidamente uma regra de embalagem existente. */
export async function togglePackagingRuleActive(ruleId: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, COLLECTION, ruleId), { active: Boolean(active), updatedAt: serverTimestamp() });
  } catch (error) {
    return handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION}/${ruleId}`);
  }
}

/** Remove definitivamente uma regra de embalagem (permitido apenas para administradores nas regras). */
export async function deletePackagingRule(ruleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION, ruleId));
  } catch (error) {
    return handleFirestoreError(error, OperationType.DELETE, `${COLLECTION}/${ruleId}`);
  }
}
