import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocsMock, limitMock, startAfterMock, orderByMock, documentIdMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
  startAfterMock: vi.fn((docRef: unknown) => ({ type: 'startAfter', docRef })),
  orderByMock: vi.fn((field: unknown) => ({ type: 'orderBy', field })),
  documentIdMock: vi.fn(() => '__name__'),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  documentId: documentIdMock,
  getDocs: getDocsMock,
  limit: limitMock,
  orderBy: orderByMock,
  query: vi.fn((...parts: unknown[]) => ({ parts })),
  startAfter: startAfterMock,
}));

vi.mock('./firebaseConfig', () => ({ db: {} }));

import { fetchAllCollectionDocs, fetchAllPaginated, fetchPaginatedSlice } from './firestorePagination';

describe('firestorePagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carrega múltiplas páginas via startAfter até receber menos documentos que o tamanho do lote', async () => {
    const d1 = { id: '1', data: () => ({ n: 1 }) };
    const d2 = { id: '2', data: () => ({ n: 2 }) };
    const d3 = { id: '3', data: () => ({ n: 3 }) };

    getDocsMock
      .mockResolvedValueOnce({ docs: [d1, d2] })
      .mockResolvedValueOnce({ docs: [d3] });

    const result = await fetchAllPaginated(
      { col: 'orders' } as never,
      (snap) => snap.id,
      2,
    );

    expect(result).toEqual(['1', '2', '3']);
    expect(getDocsMock).toHaveBeenCalledTimes(2);
    expect(startAfterMock).toHaveBeenCalledWith(d2);
    expect(limitMock).toHaveBeenCalledWith(2);
  });

  it('carrega coleção inteira ordenada por documentId em fetchAllCollectionDocs', async () => {
    getDocsMock.mockResolvedValueOnce({
      docs: [{ id: 'a', data: () => ({ ok: true }) }],
    });

    const items = await fetchAllCollectionDocs('customers', (s) => s.id);
    expect(items).toEqual(['a']);
    expect(orderByMock).toHaveBeenCalledWith('__name__');
  });

  it('retorna fatia com cursor e flag hasMore no fetchPaginatedSlice', async () => {
    const d1 = { id: '1', data: () => ({}) };
    const d2 = { id: '2', data: () => ({}) };
    const d3 = { id: '3', data: () => ({}) };

    getDocsMock.mockResolvedValueOnce({ docs: [d1, d2, d3] });

    const slice = await fetchPaginatedSlice({ col: 'notes' } as never, (s) => s.id, null, 2);
    expect(slice.items).toEqual(['1', '2']);
    expect(slice.cursor).toBe(d2);
    expect(slice.hasMore).toBe(true);
    expect(limitMock).toHaveBeenCalledWith(3);
  });
});
