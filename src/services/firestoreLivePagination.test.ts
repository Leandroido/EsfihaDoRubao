import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocsMock, onSnapshotMock, startAfterMock, limitMock } = vi.hoisted(() => ({
  getDocsMock: vi.fn(),
  onSnapshotMock: vi.fn(),
  startAfterMock: vi.fn((docRef: unknown) => ({ type: 'startAfter', docRef })),
  limitMock: vi.fn((n: number) => ({ type: 'limit', n })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  documentId: vi.fn(() => '__name__'),
  getDocs: getDocsMock,
  limit: limitMock,
  onSnapshot: onSnapshotMock,
  orderBy: vi.fn(),
  query: vi.fn((...parts: unknown[]) => ({ parts })),
  startAfter: startAfterMock,
}));

vi.mock('./firebaseConfig', () => ({ auth: { currentUser: null }, db: {} }));

import { subscribeChunkedQuery } from './firestoreLivePagination';

describe('firestoreLivePagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('entrega primeiro lote sem chamadas extras quando abaixo do limite de página', () => {
    const unsub = vi.fn();
    onSnapshotMock.mockImplementationOnce((_q: unknown, onNext: (s: unknown) => void) => {
      onNext({ docs: [{ id: 'a' }, { id: 'b' }] });
      return unsub;
    });

    const onData = vi.fn();
    const stop = subscribeChunkedQuery('products', { col: 'products' } as never, (s) => s.id, onData, vi.fn(), 5);

    expect(onData).toHaveBeenCalledWith(['a', 'b']);
    expect(getDocsMock).not.toHaveBeenCalled();
    stop();
    expect(unsub).toHaveBeenCalledTimes(1);
  });

  it('carrega lotes adicionais via startAfter quando a primeira página atinge o limite', async () => {
    const d1 = { id: 'a' };
    const d2 = { id: 'b' };
    onSnapshotMock.mockImplementationOnce((_q: unknown, onNext: (s: unknown) => void) => {
      onNext({ docs: [d1, d2] });
      return vi.fn();
    });
    getDocsMock.mockResolvedValueOnce({ docs: [{ id: 'c' }] });

    const onData = vi.fn();
    subscribeChunkedQuery('products', { col: 'products' } as never, (s) => s.id, onData, vi.fn(), 2);

    await vi.waitFor(() => {
      expect(onData).toHaveBeenCalledWith(['a', 'b', 'c']);
    });
    expect(startAfterMock).toHaveBeenCalledWith(d2);
  });
});
