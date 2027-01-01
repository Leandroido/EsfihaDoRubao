/** Cargos padronizados disponíveis para o cadastro da equipe da loja. */
export type StaffRole = 'esfiheiro' | 'ajudante' | 'atendente' | 'motoboy' | 'gerente';

/** Cadastro administrativo de um membro da equipe e sua diária padrão em centavos. */
export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  defaultDailyRateCents: number;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada do formulário de criação ou edição de membro da equipe. */
export interface StaffMemberInput {
  name: string;
  role: StaffRole;
  defaultDailyRateCents: number;
  active: boolean;
}

/** Lançamento de membro da equipe escalado em uma data de operação (ISO YYYY-MM-DD). */
export interface DailyStaffEntry {
  id: string;
  operationDate: string;
  staffMemberId: string;
  staffName: string;
  staffRole: StaffRole;
  dailyRateCents: number;
  notes: string;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para lançamento ou edição da escala/diária de um membro no dia. */
export interface DailyStaffInput {
  operationDate: string;
  staffMemberId: string;
  staffName: string;
  staffRole: StaffRole;
  dailyRateCents: number;
  notes: string;
  active?: boolean;
}

/** Resumo financeiro diário consolidando lucro bruto, custo com equipe e lucro líquido em centavos. */
export interface DailyProfitSummary {
  grossProfitCents: number;
  totalStaffCostCents: number;
  netProfitCents: number;
  hasCostData: boolean;
  totalItemsQty: number;
  itemsWithCostQty: number;
}
