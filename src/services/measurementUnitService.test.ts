import { describe, expect, it, vi } from 'vitest';
import {
  createMeasurementUnit,
  deleteMeasurementUnit,
  seedDefaultUnitsAndConversions,
  toggleMeasurementUnitActive,
  updateMeasurementUnit,
} from './measurementUnitService';

const addDoc = vi.fn(async () => ({ id: 'unit-1' }));
const updateDoc = vi.fn(async () => undefined);
const deleteDoc = vi.fn(async () => undefined);
const batchSet = vi.fn();
const batchCommit = vi.fn(async () => undefined);

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => ({ name })),
  doc: vi.fn((_colOrDb, col?: string, id?: string) => ({ col, id })),
  documentId: vi.fn(() => '__name__'),
  getDocs: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  startAfter: vi.fn(),
  addDoc: (...args: unknown[]) => addDoc(...(args as [])),
  updateDoc: (...args: unknown[]) => updateDoc(...(args as [])),
  deleteDoc: (...args: unknown[]) => deleteDoc(...(args as [])),
  writeBatch: vi.fn(() => ({ set: batchSet, commit: batchCommit })),
}));

vi.mock('./firebaseConfig', () => ({
  db: {},
  timestampToIso: (v: unknown) => String(v ?? ''),
}));

describe('measurementUnitService', () => {
  it('cria, atualiza, alterna e exclui unidades', async () => {
    const id = await createMeasurementUnit('u1', { code: 'cx', name: 'Caixa', active: true });
    expect(id).toBe('unit-1');
    expect(addDoc).toHaveBeenCalledTimes(1);

    await updateMeasurementUnit('unit-1', { code: 'cx', name: 'Caixa 12', active: true });
    await toggleMeasurementUnitActive('unit-1', false);
    await deleteMeasurementUnit('unit-1');

    expect(updateDoc).toHaveBeenCalledTimes(2);
    expect(deleteDoc).toHaveBeenCalledTimes(1);
  });

  it('carrega unidades e conversões padrão em batch', async () => {
    await seedDefaultUnitsAndConversions('u1');
    expect(batchSet).toHaveBeenCalledTimes(7);
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });
});
