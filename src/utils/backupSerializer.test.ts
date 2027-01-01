import { describe, expect, it } from 'vitest';
import type { BackupPayload } from '@/src/types/backup';
import { getBackupCounts, parseBackupJson, readBackupFileText, serializeFirestoreValue } from './backupSerializer';

describe('backupSerializer', () => {
  it('serializa objetos com toDate (Timestamp) recursivamente', () => {
    const fakeDate = new Date('2026-12-20T12:00:00.000Z');
    const result = serializeFirestoreValue({
      name: 'Teste',
      createdAt: { toDate: () => fakeDate },
      nested: [{ updatedAt: { toDate: () => fakeDate } }, null, 42],
    });

    expect(result).toEqual({
      name: 'Teste',
      createdAt: '2026-12-20T12:00:00.000Z',
      nested: [{ updatedAt: '2026-12-20T12:00:00.000Z' }, null, 42],
    });
  });

  it('faz parse de JSON válido e calcula contagens por coleção', () => {
    const raw = JSON.stringify({
      format: 'esfiha-do-rubao-backup',
      version: 1,
      exportedAt: '2026-12-21T10:00:00.000Z',
      data: {
        measurementUnits: [{ id: 'un', code: 'un', name: 'Unidade' }],
        unitConversions: [],
        ingredients: [{ id: 'ing-1', name: 'Farinha' }, { id: '' }],
        products: [{ id: 'p-1', name: 'Carne' }],
        deliveryZones: [],
        customers: [{ id: '12999990000', phoneKey: '12999990000', name: 'Ana' }],
        purchaseNotes: [],
        ingredientPriceHistory: [],
        orders: [],
        staffMembers: [{ id: 'sm-1', name: 'Motoboy', role: 'motoboy', defaultDailyRateCents: 8000 }],
        dailyStaff: [{ id: 'ds-1', operationDate: '2026-12-20', staffMemberId: 'sm-1', staffName: 'Motoboy', staffRole: 'motoboy', dailyRateCents: 8000 }],
        storeSettings: { pixKey: '123' },
        invitedUsers: [],
      },
    });

    const { payload, error } = parseBackupJson(raw);
    expect(error).toBeNull();
    expect(payload).not.toBeNull();

    const counts = getBackupCounts(payload as BackupPayload);
    expect(counts.measurementUnits).toBe(1);
    expect(counts.ingredients).toBe(1);
    expect(counts.products).toBe(1);
    expect(counts.customers).toBe(1);
    expect(counts.staffMembers).toBe(1);
    expect(counts.dailyStaff).toBe(1);
    expect(counts.storeSettings).toBe(1);
    expect(counts.orders).toBe(0);
  });

  it('converte automaticamente arquivos legados com expenseTypes e dailyExpenses mapeando outros para ajudante', () => {
    const legacy = JSON.stringify({
      format: 'esfiha-do-rubao-backup',
      version: 1,
      exportedAt: '2026-12-21T10:00:00.000Z',
      data: {
        expenseTypes: [{ id: 'et-1', name: 'Apoio', role: 'outros', defaultAmountCents: 6000, active: true }],
        dailyExpenses: [{ id: 'de-1', operationDate: '2026-12-20', expenseTypeId: 'et-1', expenseName: 'Apoio', expenseRole: 'outros', amountCents: 6500, notes: 'Extra' }],
      },
    });
    const { payload, error } = parseBackupJson(legacy);
    expect(error).toBeNull();
    expect(payload?.data.staffMembers).toEqual([
      { id: 'et-1', name: 'Apoio', role: 'ajudante', defaultDailyRateCents: 6000, active: true },
    ]);
    expect(payload?.data.dailyStaff).toEqual([
      { id: 'de-1', operationDate: '2026-12-20', staffMemberId: 'et-1', staffName: 'Apoio', staffRole: 'ajudante', dailyRateCents: 6500, notes: 'Extra' },
    ]);
  });

  it('aceita JSON com BOM UTF-8 e lê arquivos com ou sem file.text()', async () => {
    const raw = JSON.stringify({ format: 'esfiha-do-rubao-backup', version: 1, exportedAt: '2026-12-27T10:00:00.000Z', data: { products: [{ id: 'p1' }] } });
    const bomParsed = parseBackupJson(`\uFEFF  ${raw} `);
    expect(bomParsed.error).toBeNull();
    expect(bomParsed.payload?.data.products).toHaveLength(1);

    const fileWithoutText = new File([raw], 'backup.json', { type: 'application/json' });
    Object.defineProperty(fileWithoutText, 'text', { value: undefined });
    await expect(readBackupFileText(fileWithoutText)).resolves.toBe(raw);
  });

  it('rejeita JSON malformado ou formato inválido', () => {
    expect(parseBackupJson('{invalido').error).toMatch(/ler o arquivo JSON/i);
    expect(parseBackupJson(JSON.stringify({ format: 'outro', version: 1, data: {} })).error).toMatch(/inválido/i);
    expect(parseBackupJson(JSON.stringify({ format: 'esfiha-do-rubao-backup', version: 2, data: {} })).payload).toBeNull();
  });
});
