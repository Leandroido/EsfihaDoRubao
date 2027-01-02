import type { Order } from '@/src/types/order';
import type { DailyStaffEntry } from '@/src/types/staff';
import { formatCents } from '@/src/utils/currency';
import { buildStaffPeriodReport, STAFF_ROLE_SHORT_LABELS } from '@/src/utils/staffReportMath';

interface StaffReportSectionProps {
  entries: readonly DailyStaffEntry[];
  orders: readonly Order[];
  grossRevenueCents: number;
}

const formatPct = (value: number | null): string =>
  value === null ? '—' : `${value.toFixed(1).replace('.', ',')}%`;

/** Relatório exclusivo de administrador: custo com equipe por cargo, detalhamento por pessoa e taxas de motoboy. */
export function StaffReportSection({ entries, orders, grossRevenueCents }: StaffReportSectionProps) {
  const report = buildStaffPeriodReport(entries, orders, grossRevenueCents);

  if (report.totalShiftsCount === 0 && report.people.length === 0 && report.unassignedDeliveriesCount === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhum lançamento de equipe no período</p>
        <p className="mt-1 text-xs text-[#5C534E]">Ajuste as datas ou lance a escala do dia para acompanhar os custos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Total pago à equipe</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalPaidCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{formatPct(report.grossRevenueSharePct)} do faturamento bruto</p>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Turnos lançados</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{report.totalShiftsCount}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">Inclui diárias proporcionais (inativas)</p>
        </div>
        <div className="rounded-2xl border border-[#E6E2DC] bg-white p-4">
          <p className="text-xs font-semibold text-[#5C534E]">Taxas de entrega</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#1E1916] tabular-nums">{formatCents(report.totalDeliveryFeesCents)}</p>
          <p className="mt-1 text-[11px] text-[#5C534E]">{report.totalDeliveriesCount} entrega(s) válida(s) no período</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Custo por função / cargo</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">Cargo</th>
                <th className="px-3 py-2.5 text-right">Turnos</th>
                <th className="px-3 py-2.5 text-right">Total pago</th>
                <th className="px-4 py-2.5 text-right">% sobre fat. bruto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {report.roles.map((row) => (
                <tr key={row.role}>
                  <td className="px-4 py-2.5 font-medium text-[#1E1916]">{row.label}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.shiftsCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.totalPaidCents)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatPct(row.grossRevenueSharePct)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-[#E6E2DC] bg-[#FAF9F6] font-semibold">
              <tr>
                <td className="px-4 py-2.5 text-[#1E1916]">Total</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{report.totalShiftsCount}</td>
                <td className="px-3 py-2.5 text-right font-mono text-[#1E1916] tabular-nums">{formatCents(report.totalPaidCents)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatPct(report.grossRevenueSharePct)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Detalhamento por pessoa e taxas de motoboy</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">Pessoa</th>
                <th className="px-3 py-2.5">Cargo</th>
                <th className="px-3 py-2.5 text-right">Turnos</th>
                <th className="px-3 py-2.5 text-right">Média / turno</th>
                <th className="px-3 py-2.5 text-right">Total pago</th>
                <th className="px-4 py-2.5 text-right">Taxas de entrega</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {report.people.map((person) => (
                <tr key={person.key}>
                  <td className="px-4 py-2.5 font-medium text-[#1E1916]">
                    <span>{person.name}</span>
                    {person.inactiveShiftsCount > 0 && (
                      <span className="ml-2 inline-block rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        {person.inactiveShiftsCount} saída ant.
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#5C534E]">{STAFF_ROLE_SHORT_LABELS[person.role]}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{person.shiftsCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{person.shiftsCount > 0 ? formatCents(person.averageShiftCents) : '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(person.totalPaidCents)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#B73116] tabular-nums">
                    {person.role === 'motoboy' || person.deliveriesCount > 0 ? formatCents(person.deliveryFeesCents) : '—'}
                  </td>
                </tr>
              ))}
              {report.unassignedDeliveriesCount > 0 && (
                <tr className="bg-[#FAF9F6]">
                  <td className="px-4 py-2.5 font-semibold text-[#5C534E]">Sem motoboy</td>
                  <td className="px-3 py-2.5 text-[#5C534E]">Motoboy</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">—</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">—</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">—</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#B73116] tabular-nums">
                    {formatCents(report.unassignedDeliveryFeesCents)}
                    <span className="ml-1 text-[10px] font-normal text-[#5C534E]">({report.unassignedDeliveriesCount})</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
