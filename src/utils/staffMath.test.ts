import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import type { DailyStaffEntry } from '@/src/types/staff';
import {
  calculateDailyProfitSummary,
  calculateDailyStaffTotalCents,
  groupStaffCostByDate,
  normalizeStaffRole,
  resolveMotoboySelection,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_ORDER,
  validateDailyStaffInput,
  validateStaffMemberInput,
} from './staffMath';

const makeEntry = (overrides: Partial<DailyStaffEntry> = {}): DailyStaffEntry => ({
  id: 'e1',
  operationDate: '2026-12-21',
  staffMemberId: 'm1',
  staffName: 'Carlos',
  staffRole: 'motoboy',
  dailyRateCents: 8000,
  notes: '',
  active: true,
  ownerId: 'u1',
  createdAt: '2026-12-21T18:00:00.000Z',
  updatedAt: '2026-12-21T18:00:00.000Z',
  ...overrides,
});

describe('staffMath', () => {
  it('define os 5 cargos padronizados com rótulos corretos', () => {
    expect(STAFF_ROLE_ORDER).toEqual(['esfiheiro', 'ajudante', 'atendente', 'motoboy', 'gerente']);
    expect(STAFF_ROLE_LABELS.esfiheiro).toBe('Esfiheiro (produção / forno)');
    expect(STAFF_ROLE_LABELS.ajudante).toBe('Ajudante (apoio geral na cozinha)');
    expect(STAFF_ROLE_LABELS.atendente).toBe('Atendente (pedidos / balcão / WhatsApp)');
    expect(STAFF_ROLE_LABELS.motoboy).toBe('Motoboy (entregas)');
    expect(STAFF_ROLE_LABELS.gerente).toBe('Gerente (dono / responsável)');
  });

  it('normaliza cargo legado outros ou desconhecido para ajudante', () => {
    expect(normalizeStaffRole('motoboy')).toBe('motoboy');
    expect(normalizeStaffRole('esfiheiro')).toBe('esfiheiro');
    expect(normalizeStaffRole('outros')).toBe('ajudante');
    expect(normalizeStaffRole('invalido')).toBe('ajudante');
    expect(normalizeStaffRole(null)).toBe('ajudante');
  });

  it('valida cadastro de membro da equipe', () => {
    expect(validateStaffMemberInput({ name: 'A', role: 'motoboy', defaultDailyRateCents: 8000, active: true })).toMatch(/mínimo 2/);
    expect(validateStaffMemberInput({ name: 'Carlos', role: 'motoboy', defaultDailyRateCents: -1, active: true })).toMatch(/diária padrão/);
    expect(validateStaffMemberInput({ name: 'Carlos', role: 'esfiheiro', defaultDailyRateCents: 12000, active: true })).toBeNull();
  });

  it('valida lançamento diário da equipe', () => {
    const valid = {
      operationDate: '2026-12-21', staffMemberId: 'm1', staffName: 'Carlos',
      staffRole: 'motoboy' as const, dailyRateCents: 8000, notes: 'Turno noite',
    };
    expect(validateDailyStaffInput(valid)).toBeNull();
    expect(validateDailyStaffInput({ ...valid, operationDate: '21/12/2026' })).toMatch(/Data inválida/);
    expect(validateDailyStaffInput({ ...valid, staffMemberId: ' ' })).toMatch(/membro/);
    expect(validateDailyStaffInput({ ...valid, dailyRateCents: -10 })).toMatch(/diária/);
    expect(validateDailyStaffInput({ ...valid, notes: 'x'.repeat(201) })).toMatch(/200/);
  });

  it('soma e agrupa custos diários com equipe por data', () => {
    const entries = [
      makeEntry({ id: '1', operationDate: '2026-12-20', dailyRateCents: 5000 }),
      makeEntry({ id: '2', operationDate: '2026-12-20', dailyRateCents: 3000 }),
      makeEntry({ id: '3', operationDate: '2026-12-21', dailyRateCents: 9000 }),
    ];
    expect(calculateDailyStaffTotalCents(entries)).toBe(17000);
    expect(groupStaffCostByDate(entries)).toEqual({
      '2026-12-20': 8000,
      '2026-12-21': 9000,
    });
  });

  it('calcula resumo de lucro diário descontando custo com equipe', () => {
    const products: Product[] = [{
      id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 1000, costCents: 400,
      ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 8, totalCostCents: 400 }],
      active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
    }];
    const orders: Order[] = [{
      id: 'o1', orderNumber: '001', operationDate: '2026-12-21', status: 'concluido',
      fulfillmentType: 'retirada', items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 1000, quantity: 10, notes: '' }],
      customerName: 'Ana', customerPhone: '', address: { street: '', number: '', neighborhood: '', complement: '' },
      subtotalCents: 10000, deliveryFeeCents: 0, totalCents: 10000, paymentMethod: 'pix',
      changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '',
    }];
    const summary = calculateDailyProfitSummary(orders, products, [makeEntry({ dailyRateCents: 2500 })], '2026-12-21');
    expect(summary.grossProfitCents).toBe(6000);
    expect(summary.totalStaffCostCents).toBe(2500);
    expect(summary.netProfitCents).toBe(3500);
    expect(summary.hasCostData).toBe(true);
  });

  it('resolve seleção de motoboy considerando apenas staffRole motoboy sem duplicatas', () => {
    expect(resolveMotoboySelection([])).toEqual({ mode: 'none', options: [] });
    expect(resolveMotoboySelection([makeEntry({ staffRole: 'ajudante' })])).toEqual({ mode: 'none', options: [] });
    const single = resolveMotoboySelection([
      makeEntry({ id: 'a', staffMemberId: 'm1', staffRole: 'motoboy' }),
      makeEntry({ id: 'b', staffMemberId: 'm1', staffRole: 'motoboy' }),
      makeEntry({ id: 'c', staffMemberId: 'm2', staffRole: 'esfiheiro' }),
    ]);
    expect(single.mode).toBe('auto');
    expect(single.options).toHaveLength(1);
    const multi = resolveMotoboySelection([
      makeEntry({ id: 'a', staffMemberId: 'm1', staffName: 'Carlos', staffRole: 'motoboy' }),
      makeEntry({ id: 'b', staffMemberId: 'm2', staffName: 'Pedro', staffRole: 'motoboy' }),
    ]);
    expect(multi.mode).toBe('pick');
    expect(multi.options).toHaveLength(2);
  });
});
