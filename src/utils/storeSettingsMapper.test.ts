import { describe, expect, it } from 'vitest';
import {
  buildStoreSettingsWritePayload,
  isValidOperationDateIso,
  mapFirestoreDocToStoreSettings,
} from './storeSettingsMapper';

describe('storeSettingsMapper', () => {
  it('valida data operacional estritamente no formato YYYY-MM-DD', () => {
    expect(isValidOperationDateIso('2026-12-31')).toBe(true);
    expect(isValidOperationDateIso(' 2026-12-31 ')).toBe(true);
    expect(isValidOperationDateIso('31-12-2026')).toBe(false);
    expect(isValidOperationDateIso(null)).toBe(false);
    expect(isValidOperationDateIso('')).toBe(false);
  });

  it('mapeia documento com fallback closed para shiftStatus e preserva turno aberto', () => {
    const closed = mapFirestoreDocToStoreSettings(
      { pixKey: 'k', pixMerchantName: 'M', pixMerchantCity: 'C', updatedBy: 'u1', updatedAt: 'ts' },
      () => '2026-12-31T00:00:00.000Z',
    );
    expect(closed.shiftStatus).toBe('closed');
    expect(closed.activeOperationDate).toBeNull();
    expect(closed.shiftOpenedAt).toBeNull();

    const open = mapFirestoreDocToStoreSettings(
      {
        pixKey: 'k',
        pixMerchantName: 'M',
        pixMerchantCity: 'C',
        storeAddress: ' Rua X, 1 ',
        basePrepMinutes: 12,
        kitchenCapacityPerMin: 2.5,
        packagingMinutes: 0,
        activeOperationDate: '2026-12-31',
        shiftStatus: 'open',
        shiftOpenedAt: 'ts-open',
        updatedBy: 'u1',
        updatedAt: 'ts',
      },
      (v) => (v === 'ts-open' ? '2026-12-31T18:00:00.000Z' : '2026-12-31T19:00:00.000Z'),
    );
    expect(open.storeAddress).toBe('Rua X, 1');
    expect(open.basePrepMinutes).toBe(12);
    expect(open.kitchenCapacityPerMin).toBe(2.5);
    expect(open.packagingMinutes).toBe(0);
    expect(open.shiftStatus).toBe('open');
    expect(open.activeOperationDate).toBe('2026-12-31');
    expect(open.shiftOpenedAt).toBe('2026-12-31T18:00:00.000Z');
  });

  it('sanitiza payload de gravação incluindo campos opcionais válidos e nulando inválidos', () => {
    const payload = buildStoreSettingsWritePayload(
      'admin-1',
      {
        pixKey: ' 123 ',
        pixMerchantName: 'Loja',
        pixMerchantCity: 'Cidade',
        storeAddress: ' Rua B, 20 ',
        basePrepMinutes: -5,
        ovenBakeMinutes: 8,
      },
      'TS',
    );

    expect(payload).toEqual({
      pixKey: '123',
      pixMerchantName: 'Loja',
      pixMerchantCity: 'Cidade',
      storeAddress: 'Rua B, 20',
      basePrepMinutes: null,
      ovenBakeMinutes: 8,
      updatedBy: 'admin-1',
      updatedAt: 'TS',
    });
  });
});
