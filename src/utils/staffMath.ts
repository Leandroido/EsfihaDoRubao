import type { Product } from '@/src/types/catalog';
import type { Order } from '@/src/types/order';
import type { DailyProfitSummary, DailyStaffEntry, DailyStaffInput, StaffMemberInput, StaffRole } from '@/src/types/staff';
import { buildSalesPeriodReport } from './reportMath';
import { VALIDATION_LIMITS } from './validation';

/** Ordem padrão de exibição dos cargos da equipe. */
export const STAFF_ROLE_ORDER: readonly StaffRole[] = ['esfiheiro', 'ajudante', 'atendente', 'motoboy', 'gerente'];

/** Rótulos legíveis padronizados para os cargos da equipe. */
export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  esfiheiro: 'Esfiheiro (produção / forno)',
  ajudante: 'Ajudante (apoio geral na cozinha)',
  atendente: 'Atendente (pedidos / balcão / WhatsApp)',
  motoboy: 'Motoboy (entregas)',
  gerente: 'Gerente (dono / responsável)',
};

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Normaliza um cargo da equipe, convertendo o valor legado 'outros' para 'ajudante'. */
export function normalizeStaffRole(value: unknown): StaffRole {
  return typeof value === 'string' && (STAFF_ROLE_ORDER as readonly string[]).includes(value) ? (value as StaffRole) : 'ajudante';
}

/** Valida os dados de cadastro ou edição de um membro da equipe. */
export function validateStaffMemberInput(input: StaffMemberInput): string | null {
  const name = input.name.trim();
  if (name.length < 2) return 'Informe o nome do membro da equipe (mínimo 2 caracteres).';
  if (name.length > VALIDATION_LIMITS.ingredientNameMax) return 'Nome muito longo.';
  if (!STAFF_ROLE_ORDER.includes(input.role)) return 'Cargo inválido.';
  if (!Number.isInteger(input.defaultDailyRateCents) || input.defaultDailyRateCents < 0) return 'Informe uma diária padrão válida.';
  if (input.defaultDailyRateCents > VALIDATION_LIMITS.maxPriceCents) return 'Valor acima do limite permitido.';
  return null;
}

/** Valida os dados de um lançamento diário de membro da equipe. */
export function validateDailyStaffInput(input: DailyStaffInput): string | null {
  if (!DATE_ISO_REGEX.test(input.operationDate)) return 'Data inválida.';
  if (!input.staffMemberId.trim()) return 'Selecione um membro da equipe.';
  if (input.staffName.trim().length < 2) return 'Nome inválido.';
  if (!STAFF_ROLE_ORDER.includes(input.staffRole)) return 'Cargo inválido.';
  if (!Number.isInteger(input.dailyRateCents) || input.dailyRateCents < 0) return 'Informe uma diária válida (zero ou maior).';
  if (input.dailyRateCents > VALIDATION_LIMITS.maxPriceCents) return 'Valor acima do limite permitido.';
  if (input.notes.trim().length > 200) return 'Observação deve ter até 200 caracteres.';
  return null;
}

/** Soma o custo total em centavos das diárias da equipe. */
export function calculateDailyStaffTotalCents(entries: readonly Pick<DailyStaffEntry, 'dailyRateCents'>[]): number {
  return entries.reduce((sum, entry) => sum + Math.max(0, Math.trunc(entry.dailyRateCents)), 0);
}

/** Agrupa o custo total com equipe em centavos por data ISO (YYYY-MM-DD). */
export function groupStaffCostByDate(entries: readonly Pick<DailyStaffEntry, 'operationDate' | 'dailyRateCents'>[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const entry of entries) map[entry.operationDate] = (map[entry.operationDate] ?? 0) + Math.max(0, Math.trunc(entry.dailyRateCents));
  return map;
}

/** Calcula lucro bruto (sobre itens com custo), custo com equipe e lucro líquido em centavos. */
export function calculateDailyProfitSummary(
  orders: readonly Order[], products: readonly Product[], entries: readonly Pick<DailyStaffEntry, 'dailyRateCents'>[], dateIso: string,
): DailyProfitSummary {
  const report = buildSalesPeriodReport(orders, products, dateIso, dateIso);
  const totalStaffCostCents = calculateDailyStaffTotalCents(entries);
  const grossProfitCents = report.totalProfitCents;
  return {
    grossProfitCents, totalStaffCostCents, netProfitCents: grossProfitCents - totalStaffCostCents,
    hasCostData: report.itemsWithCostQty > 0, totalItemsQty: report.totalItemsQty, itemsWithCostQty: report.itemsWithCostQty,
  };
}

/** Resultado da resolução de motoboy considerando apenas motoboys escalados no dia. */
export type MotoboySelectionResult =
  | { mode: 'auto'; motoboy: DailyStaffEntry; options: DailyStaffEntry[] }
  | { mode: 'pick'; options: DailyStaffEntry[] }
  | { mode: 'none'; options: DailyStaffEntry[] };

/** Resolve o motoboy do pedido usando exclusivamente os motoboys presentes na escala do dia. */
export function resolveMotoboySelection(dailyStaff: readonly DailyStaffEntry[]): MotoboySelectionResult {
  const seen = new Set<string>();
  const todayMotoboys: DailyStaffEntry[] = [];
  for (const entry of dailyStaff) {
    if (entry.staffRole !== 'motoboy' || seen.has(entry.staffMemberId)) continue;
    seen.add(entry.staffMemberId);
    todayMotoboys.push(entry);
  }
  if (todayMotoboys.length === 1) return { mode: 'auto', motoboy: todayMotoboys[0], options: todayMotoboys };
  if (todayMotoboys.length > 1) return { mode: 'pick', options: todayMotoboys };
  return { mode: 'none', options: [] };
}
