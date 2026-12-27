import { describe, expect, it, vi } from 'vitest';
import {
  createUnitConversion,
  deleteUnitConversion,
  toggleUnitConversionActive,
  updateUnitConversion,
} from './unitConversionService';

const addDoc = vi.fn(async () => ({ id: 'conv-1' }));
const updateDoc = vi.fn(async () => undefined);
const deleteDoc = vi.fn(async () => undefined);

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => ({ name })),
  doc: vi.fn((_db, col: string, id: string) => ({ col, id })),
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
}));

vi.mock('./firebaseConfig', () => ({
  db: {},
  timestampToIso: (v: unknown) => String(v ?? ''),
}));

describe('unitConversionService', () => {
  it('executa create, update, toggle e delete de conversões', async () => {
    const id = await createUnitConversion('u1', { fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true });
    expect(id).toBe('conv-1');

    await updateUnitConversion('conv-1', { fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true });
    await toggleUnitConversionActive('conv-1', false);
    await deleteUnitConversion('conv-1');

    expect(addDoc).toHaveBeenCalledTimes(1);
    expect(updateDoc).toHaveBeenCalledTimes(2);
    expect(deleteDoc).toHaveBeenCalledTimes(1);
  });
});
