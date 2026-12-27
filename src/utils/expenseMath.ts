import type { Product } from '@/src/types/catalog';
import type { DailyExpense, DailyExpenseInput, DailyProfitSummary, ExpenseRole, ExpenseTypeInput } from '@/src/types/expense';
import type { Order } from '@/src/types/order';
import { buildSalesPeriodReport } from './reportMath';
import { VALIDATION_LIMITS } from './validation';

/** Ordem padrão de exibição das categorias de gastos. */
export const EXPENSE_ROLE_ORDER: readonly ExpenseRole[] = ['motoboy', 'atendente', 'ajudante', 'outros'];

/** Rótulos legíveis para as categorias/funções de gastos. */
export const EXPENSE_ROLE_LABELS: Record<ExpenseRole, string> = {
  motoboy: 'Motoboy',
  atendente: 'Atendente',
  ajudante: 'Ajudante',
  outros: 'Outros',
};

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Valida os dados de cadastro ou edição de um tipo de gasto. */
export function validateExpenseTypeInput(input: ExpenseTypeInput): string | null {
  const name = input.name.trim();
  if (name.length < 2) return 'Informe o nome do gasto (mínimo 2 caracteres).';
  if (name.length > VALIDATION_LIMITS.ingredientNameMax) return 'Nome do gasto muito longo.';
  if (!EXPENSE_ROLE_ORDER.includes(input.role)) return 'Categoria de gasto inválida.';
  if (!Number.isInteger(input.defaultAmountCents) || input.defaultAmountCents < 0) return 'Informe um valor padrão válido.';
  if (input.defaultAmountCents > VALIDATION_LIMITS.maxPriceCents) return 'Valor acima do limite permitido.';
  return null;
}

/** Valida os dados de um lançamento de gasto do dia. */
export function validateDailyExpenseInput(input: DailyExpenseInput): string | null {
  if (!DATE_ISO_REGEX.test(input.operationDate)) return 'Data inválida.';
  if (!input.expenseTypeId.trim()) return 'Selecione um gasto cadastrado.';
  if (input.expenseName.trim().length < 2) return 'Nome do gasto inválido.';
  if (!EXPENSE_ROLE_ORDER.includes(input.expenseRole)) return 'Categoria de gasto inválida.';
  if (!Number.isInteger(input.amountCents) || input.amountCents < 0) return 'Informe um valor válido (zero ou maior).';
  if (input.amountCents > VALIDATION_LIMITS.maxPriceCents) return 'Valor acima do limite permitido.';
  if (input.notes.trim().length > 200) return 'Observação deve ter até 200 caracteres.';
  return null;
}

/** Soma o total em centavos de uma lista de gastos diários. */
export function calculateDailyExpensesTotalCents(expenses: readonly Pick<DailyExpense, 'amountCents'>[]): number {
  return expenses.reduce((sum, entry) => sum + Math.max(0, Math.trunc(entry.amountCents)), 0);
}

/** Agrupa os valores de gastos em centavos por data ISO (YYYY-MM-DD). */
export function groupExpensesTotalByDate(expenses: readonly Pick<DailyExpense, 'operationDate' | 'amountCents'>[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const entry of expenses) {
    map[entry.operationDate] = (map[entry.operationDate] ?? 0) + Math.max(0, Math.trunc(entry.amountCents));
  }
  return map;
}

/** Calcula lucro bruto (sobre itens com custo), gastos do dia e lucro líquido em centavos. */
export function calculateDailyProfitSummary(
  orders: readonly Order[],
  products: readonly Product[],
  expenses: readonly Pick<DailyExpense, 'amountCents'>[],
  dateIso: string,
): DailyProfitSummary {
  const report = buildSalesPeriodReport(orders, products, dateIso, dateIso);
  const totalExpensesCents = calculateDailyExpensesTotalCents(expenses);
  const grossProfitCents = report.totalProfitCents;
  return {
    grossProfitCents,
    totalExpensesCents,
    netProfitCents: grossProfitCents - totalExpensesCents,
    hasCostData: report.itemsWithCostQty > 0,
    totalItemsQty: report.totalItemsQty,
    itemsWithCostQty: report.itemsWithCostQty,
  };
}
/** Resultado da resolução de motoboy considerando apenas os motoboys lançados nos gastos do dia. */
export type MotoboySelectionResult =
  | { mode: 'auto'; motoboy: DailyExpense; options: DailyExpense[] }
  | { mode: 'pick'; options: DailyExpense[] }
  | { mode: 'none'; options: DailyExpense[] };

/** Resolve o motoboy do pedido usando exclusivamente os motoboys presentes nos gastos do dia. */
export function resolveMotoboySelection(dailyExpenses: readonly DailyExpense[]): MotoboySelectionResult {
  const seen = new Set<string>();
  const todayMotoboys: DailyExpense[] = [];
  for (const entry of dailyExpenses) {
    if (entry.expenseRole !== 'motoboy' || seen.has(entry.expenseTypeId)) continue;
    seen.add(entry.expenseTypeId);
    todayMotoboys.push(entry);
  }
  if (todayMotoboys.length === 1) return { mode: 'auto', motoboy: todayMotoboys[0], options: todayMotoboys };
  if (todayMotoboys.length > 1) return { mode: 'pick', options: todayMotoboys };
  return { mode: 'none', options: [] };
}
