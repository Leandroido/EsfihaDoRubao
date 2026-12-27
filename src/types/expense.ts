/** Categorias/funções disponíveis para o cadastro de gastos diários. */
export type ExpenseRole = 'motoboy' | 'atendente' | 'ajudante' | 'outros';

/** Cadastro administrativo de um tipo/beneficiário de gasto diário (ex.: Motoboy). */
export interface ExpenseType {
  id: string;
  name: string;
  role: ExpenseRole;
  defaultAmountCents: number;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada do formulário de criação ou edição de tipo de gasto. */
export interface ExpenseTypeInput {
  name: string;
  role: ExpenseRole;
  defaultAmountCents: number;
  active: boolean;
}

/** Lançamento de gasto efetuado em uma data de operação (ISO YYYY-MM-DD). */
export interface DailyExpense {
  id: string;
  operationDate: string;
  expenseTypeId: string;
  expenseName: string;
  expenseRole: ExpenseRole;
  amountCents: number;
  notes: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para lançamento ou edição de um gasto do dia. */
export interface DailyExpenseInput {
  operationDate: string;
  expenseTypeId: string;
  expenseName: string;
  expenseRole: ExpenseRole;
  amountCents: number;
  notes: string;
}

/** Resumo financeiro diário consolidando lucro bruto, gastos e lucro líquido em centavos. */
export interface DailyProfitSummary {
  grossProfitCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  hasCostData: boolean;
  totalItemsQty: number;
  itemsWithCostQty: number;
}
