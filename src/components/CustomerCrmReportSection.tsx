import type { CustomerCrmReport } from '@/src/types/report';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';

interface CustomerCrmReportSectionProps {
  report: CustomerCrmReport;
  loading: boolean;
  error: string | null;
}

/** Relatório de CRM com Top Clientes (VIPs) e Clientes Sumidos (2+ pedidos e > 30 dias sem pedir). */
export function CustomerCrmReportSection({ report, loading, error }: CustomerCrmReportSectionProps) {
  if (error) {
    return <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>;
  }
  if (loading) {
    return <p className="py-16 text-center text-sm text-[#5C534E]">Carregando histórico de clientes...</p>;
  }
  if (report.totalTrackedCustomers === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E2DC] bg-white px-6 py-12 text-center">
        <p className="text-sm font-semibold text-[#1E1916]">Nenhum cliente com telefone encontrado</p>
        <p className="mt-1 text-xs text-[#5C534E]">Pedidos com telefone preenchido aparecem automaticamente aqui.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE8] px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-[#1E1916]">Clientes sumidos (recompra)</h2>
            <p className="mt-0.5 text-[11px] text-[#5C534E]">Clientes com 2 ou mais pedidos que não pedem há mais de 30 dias.</p>
          </div>
          <span className="text-xs font-semibold text-[#B73116]">{report.inactiveCustomers.length} para reativar</span>
        </div>
        {report.inactiveCustomers.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-[#5C534E]">Nenhum cliente recorrente inativo há mais de 30 dias.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
                <tr>
                  <th className="px-4 py-2.5">Cliente</th>
                  <th className="px-3 py-2.5 text-right">Pedidos</th>
                  <th className="px-3 py-2.5 text-right">Total gasto</th>
                  <th className="px-3 py-2.5 text-right">Último pedido</th>
                  <th className="px-3 py-2.5 text-right">Dias sem pedir</th>
                  <th className="px-4 py-2.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE8]">
                {report.inactiveCustomers.map((row) => (
                  <tr key={row.phoneKey}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-[#1E1916]">{row.name}</p>
                      <p className="text-[11px] text-[#5C534E]">{row.phone}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.ordersCount}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.totalSpentCents)}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatDateBr(row.lastOrderDate)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-[#B73116] tabular-nums">{row.daysSinceLastOrder} d</td>
                    <td className="px-4 py-2.5 text-right">
                      <a
                        href={row.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white transition-colors hover:bg-emerald-700"
                      >
                        Chamar no WhatsApp
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE8] px-4 py-3">
          <h2 className="text-sm font-bold text-[#1E1916]">Top clientes (VIPs)</h2>
          <span className="text-xs font-medium text-[#5C534E]">{report.totalTrackedCustomers} cliente(s) identificado(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="bg-[#FAF9F6] text-[11px] font-semibold text-[#5C534E]">
              <tr>
                <th className="px-4 py-2.5">#</th>
                <th className="px-3 py-2.5">Cliente</th>
                <th className="px-3 py-2.5 text-right">Pedidos</th>
                <th className="px-3 py-2.5 text-right">Total gasto</th>
                <th className="px-4 py-2.5 text-right">Último pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {report.topCustomers.map((row, idx) => (
                <tr key={row.phoneKey}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#5C534E] tabular-nums">{idx + 1}</td>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-[#1E1916]">{row.name}</p>
                    <p className="text-[11px] text-[#5C534E]">{row.phone}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.ordersCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(row.totalSpentCents)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#5C534E] tabular-nums">{formatDateBr(row.lastOrderDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
