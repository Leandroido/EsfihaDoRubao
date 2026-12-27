import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import {
  calculateDailyExpensesTotalCents,
  calculateDailyProfitSummary,
  groupExpensesTotalByDate,
  resolveMotoboySelection,
  validateDailyExpenseInput,
  validateExpenseTypeInput,
} from './expenseMath';

const PRODUCTS: Product[] = [
  {
    id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 1000, costCents: 400,
    ingredients: [{ ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 8, totalCostCents: 400 }],
    active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

const ORDERS: Order[] = [
  {
    id: 'o1', orderNumber: '1', operationDate: '2026-12-27', status: 'concluido', fulfillmentType: 'retirada',
    items: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 10, unitPriceCents: 1000, notes: '' }],
    customerName: 'Ana', customerPhone: '', address: { street: '', number: '', neighborhood: '', complement: '' },
    subtotalCents: 10000, deliveryFeeCents: 0, discountCents: 500, totalCents: 9500,
    paymentMethod: 'pix', changeForCents: null, changeDueCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '',
  },
];

describe('expenseMath', () => {
  it('valida dados de tipo de gasto e lançamento diário', () => {
    expect(validateExpenseTypeInput({ name: 'Motoboy', role: 'motoboy', defaultAmountCents: 8000, active: true })).toBeNull();
    expect(validateExpenseTypeInput({ name: 'A', role: 'motoboy', defaultAmountCents: 0, active: true })).toMatch(/mínimo 2/i);
    expect(validateExpenseTypeInput({ name: 'Ajudante', role: 'ajudante', defaultAmountCents: -10, active: true })).toMatch(/padrão válido/i);

    expect(validateDailyExpenseInput({
      operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8000, notes: '',
    })).toBeNull();
    expect(validateDailyExpenseInput({
      operationDate: '27/12/2026', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 8000, notes: '',
    })).toMatch(/Data inválida/i);
    expect(validateDailyExpenseInput({
      operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: 0, notes: '',
    })).toBeNull();
    expect(validateDailyExpenseInput({
      operationDate: '2026-12-27', expenseTypeId: 'e1', expenseName: 'Motoboy',
      expenseRole: 'motoboy', amountCents: -1, notes: '',
    })).toMatch(/zero ou maior/i);
  });

  it('soma gastos e agrupa totais por data ISO', () => {
    const entries = [
      { operationDate: '2026-12-27', amountCents: 8000 },
      { operationDate: '2026-12-27', amountCents: 5000 },
      { operationDate: '2026-12-26', amountCents: 4000 },
    ];
    expect(calculateDailyExpensesTotalCents(entries)).toBe(17000);
    expect(groupExpensesTotalByDate(entries)).toEqual({
      '2026-12-27': 13000,
      '2026-12-26': 4000,
    });
  });

  it('calcula lucro bruto e líquido do dia descontando descontos e gastos', () => {
    // 10 * (1000 - 400) - 500 desconto = 5500 lucro bruto; gastos = 3000 -> líquido = 2500
    const summary = calculateDailyProfitSummary(ORDERS, PRODUCTS, [{ amountCents: 3000 }], '2026-12-27');
    expect(summary).toEqual({
      grossProfitCents: 5500,
      totalExpensesCents: 3000,
      netProfitCents: 2500,
      hasCostData: true,
      totalItemsQty: 10,
      itemsWithCostQty: 10,
    });

    const withoutCost = calculateDailyProfitSummary(ORDERS, [], [{ amountCents: 3000 }], '2026-12-27');
    expect(withoutCost.hasCostData).toBe(false);
    expect(withoutCost.netProfitCents).toBe(-3000);
  });

  it('resolve motoboy considerando apenas os motoboys já lançados nos gastos do dia', () => {
    const m1: DailyExpense = { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' };
    const m2: DailyExpense = { id: 'd2', operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy 2', expenseRole: 'motoboy', amountCents: 700, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' };
    const a1: DailyExpense = { id: 'd3', operationDate: '2026-12-27', expenseTypeId: 'a1', expenseName: 'Atendente', expenseRole: 'atendente', amountCents: 9000, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' };

    expect(resolveMotoboySelection([])).toEqual({ mode: 'none', options: [] });
    expect(resolveMotoboySelection([a1])).toEqual({ mode: 'none', options: [] });
    expect(resolveMotoboySelection([m1, a1])).toMatchObject({ mode: 'auto', motoboy: m1 });

    const pick = resolveMotoboySelection([m1, m2, a1]);
    expect(pick.mode).toBe('pick');
    if (pick.mode === 'pick') expect(pick.options.map((o) => o.expenseTypeId)).toEqual(['m1', 'm2']);
  });
});
