import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeDailyMotoboysByDate } from '@/src/services/dailyStaffOps';
import type { DailyStaffEntry } from '@/src/types/staff';
import { useDailyMotoboys } from './useDailyMotoboys';

vi.mock('@/src/services/dailyStaffOps', () => ({
  subscribeDailyMotoboysByDate: vi.fn(),
}));

const ENTRY: DailyStaffEntry = {
  id: 'd1',
  operationDate: '2026-12-27',
  staffMemberId: 'm1',
  staffName: 'Motoboy 1',
  staffRole: 'motoboy',
  dailyRateCents: 8000,
  notes: '',
  active: true,
  ownerId: 'u1',
  createdAt: '',
  updatedAt: '',
};

describe('useDailyMotoboys', () => {
  beforeEach(() => vi.clearAllMocks());

  it('assina apenas motoboys ativos para despacho e mantém todos em allMotoboys', () => {
    const inactive: DailyStaffEntry = { ...ENTRY, id: 'd2', staffMemberId: 'm2', staffName: 'Motoboy 2', active: false };
    vi.mocked(subscribeDailyMotoboysByDate).mockImplementation((_date, onData) => {
      onData([ENTRY, inactive]);
      return vi.fn();
    });

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    expect(result.current.motoboys).toEqual([ENTRY]);
    expect(result.current.allMotoboys).toEqual([ENTRY, inactive]);
    expect(result.current.error).toBeNull();
  });

  it('expõe mensagem de erro quando a assinatura falha', () => {
    vi.mocked(subscribeDailyMotoboysByDate).mockImplementation((_date, _onData, onError) => {
      onError(new Error('denied'));
      return vi.fn();
    });

    const { result } = renderHook(() => useDailyMotoboys('u1', '2026-12-27'));
    expect(result.current.error).toMatch(/Erro ao carregar motoboys do dia/i);
  });
});
