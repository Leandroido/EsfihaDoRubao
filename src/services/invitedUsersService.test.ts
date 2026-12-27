import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocMock, setDocMock, updateDocMock, deleteDocMock, batchSetMock, batchCommitMock } = vi.hoisted(() => ({
  getDocMock: vi.fn(),
  setDocMock: vi.fn(async () => undefined),
  updateDocMock: vi.fn(async () => undefined),
  deleteDocMock: vi.fn(async () => undefined),
  batchSetMock: vi.fn(),
  batchCommitMock: vi.fn(async () => undefined),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, name: string) => ({ name })),
  deleteDoc: deleteDocMock,
  doc: vi.fn((_db: unknown, name: string, id: string) => ({ name, id })),
  documentId: vi.fn(() => '__name__'),
  getDoc: getDocMock,
  getDocs: vi.fn(),
  limit: vi.fn(),
  onSnapshot: vi.fn(() => vi.fn()),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  setDoc: setDocMock,
  startAfter: vi.fn(),
  updateDoc: updateDocMock,
  writeBatch: vi.fn(() => ({ set: batchSetMock, commit: batchCommitMock })),
}));

vi.mock('./firebaseConfig', () => ({
  auth: { currentUser: { uid: 'admin-1', email: 'admin@example.com', emailVerified: true, providerData: [] } },
  db: {},
  timestampToIso: (v: unknown) => String(v),
}));

import { checkUserAccess, inviteUser, removeInvitedUser, toggleInvitedUserActive } from './invitedUsersService';

describe('invitedUsersService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('autoriza administrador ativo consultando exclusivamente invitedUsers', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ active: true, role: 'admin', isPrimaryOwner: true }) });
    const res = await checkUserAccess('Admin@Example.com');
    expect(res).toEqual({ authorized: true, isAdmin: true, role: 'admin' });
    expect(batchCommitMock).not.toHaveBeenCalled();
  });

  it('registra no banco o admin padrão configurado via env na primeira autenticação se ainda não existir', async () => {
    vi.stubEnv('VITE_DEFAULT_ADMIN_EMAIL', 'owner@example.com');
    getDocMock.mockResolvedValueOnce({ exists: () => false });

    const res = await checkUserAccess('Owner@Example.com', {
      uid: 'uid-owner',
      displayName: 'Proprietário Loja',
      emailVerified: true,
    });

    expect(res).toEqual({ authorized: true, isAdmin: true, role: 'admin' });
    expect(batchSetMock).toHaveBeenCalledTimes(2);
    expect(batchSetMock).toHaveBeenNthCalledWith(
      1,
      { name: 'invitedUsers', id: 'owner@example.com' },
      expect.objectContaining({
        email: 'owner@example.com',
        role: 'admin',
        active: true,
        isPrimaryOwner: true,
        invitedBy: 'uid-owner',
      }),
    );
    expect(batchSetMock).toHaveBeenNthCalledWith(
      2,
      { name: 'settings', id: 'primaryOwner' },
      expect.objectContaining({ ownerUid: 'uid-owner' }),
    );
    expect(batchCommitMock).toHaveBeenCalledTimes(1);
  });

  it('autoriza atendente ativo e bloqueia convidado inativo ou ausente', async () => {
    getDocMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ active: true, role: 'atendente' }) });
    expect(await checkUserAccess('atendente@example.com')).toEqual({ authorized: true, isAdmin: false, role: 'atendente' });

    getDocMock.mockResolvedValueOnce({ exists: () => true, data: () => ({ active: false, role: 'atendente' }) });
    expect(await checkUserAccess('revogado@example.com')).toEqual({ authorized: false, isAdmin: false, role: null });

    getDocMock.mockResolvedValueOnce({ exists: () => false });
    expect(await checkUserAccess('estranho@example.com')).toEqual({ authorized: false, isAdmin: false, role: null });
  });

  it('convida, revoga e remove usuário normalizando o e-mail', async () => {
    await inviteUser('admin-1', { email: ' Joao@Example.com ', name: 'João', role: 'atendente', active: true });
    await toggleInvitedUserActive('Joao@Example.com', false);
    await removeInvitedUser('Joao@Example.com');
    expect(setDocMock).toHaveBeenCalledTimes(1);
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    expect(deleteDocMock).toHaveBeenCalledTimes(1);
  });
});
