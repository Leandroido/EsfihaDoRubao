import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { inviteUserMock } = vi.hoisted(() => ({
  inviteUserMock: vi.fn(async () => undefined),
}));

vi.mock('@/src/services/invitedUsersService', () => ({
  subscribeInvitedUsers: vi.fn((onData: (d: unknown[]) => void) => { onData([]); return vi.fn(); }),
  inviteUser: inviteUserMock,
  toggleInvitedUserActive: vi.fn(async () => undefined),
  removeInvitedUser: vi.fn(async () => undefined),
}));

import { useInvitedUsers, validateInvitedUserInput } from './useInvitedUsers';

describe('useInvitedUsers', () => {
  it('valida e-mail e nome antes de convidar usuário Google', async () => {
    expect(validateInvitedUserInput({ email: 'invalido', name: 'Ana', role: 'atendente', active: true })).not.toBeNull();
    expect(validateInvitedUserInput({ email: 'ana@gmail.com', name: 'A', role: 'atendente', active: true })).not.toBeNull();
    expect(validateInvitedUserInput({ email: 'ana@gmail.com', name: 'Ana', role: 'atendente', active: true })).toBeNull();

    const { result } = renderHook(() => useInvitedUsers('admin-1', true));
    let err: string | null = null;
    await act(async () => {
      err = await result.current.addInvitedUser({ email: 'ana@gmail.com', name: 'Ana', role: 'atendente', active: true });
    });
    expect(err).toBeNull();
    expect(inviteUserMock).toHaveBeenCalledTimes(1);
  });
});
