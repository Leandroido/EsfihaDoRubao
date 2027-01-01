import { useState } from 'react';
import { X } from 'lucide-react';
import { DailyStaffAddForm } from '@/src/components/DailyStaffAddForm';
import { DailyStaffListRow } from '@/src/components/DailyStaffListRow';
import type { DailyProfitSummary, DailyStaffEntry, DailyStaffInput, StaffMember } from '@/src/types/staff';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr } from '@/src/utils/date';

interface DailyStaffModalProps {
  open: boolean;
  dateIso: string;
  staffMembers: StaffMember[];
  entries: DailyStaffEntry[];
  loading: boolean;
  error: string | null;
  profitSummary: DailyProfitSummary;
  onAdd: (input: DailyStaffInput) => Promise<string | null>;
  onEdit: (id: string, patch: Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes'> & { active?: boolean }) => Promise<string | null>;
  onToggleActive?: (id: string, active: boolean) => Promise<string | null>;
  onRemove: (id: string) => void;
  onCopyPrevious?: () => Promise<{ copiedCount: number; sourceDate?: string; error?: string }>;
  onClose: () => void;
}

/** Modal administrativo para escalar a equipe do dia e acompanhar lucro bruto e líquido. */
export function DailyStaffModal({
  open, dateIso, staffMembers, entries, loading, error, profitSummary, onAdd, onEdit, onToggleActive, onRemove, onCopyPrevious, onClose,
}: DailyStaffModalProps) {
  const activeMembers = staffMembers.filter((item) => item.active);
  const [formError, setFormError] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  if (!open) return null;

  const handleCopyPrevious = async () => {
    if (!onCopyPrevious) return;
    setCopying(true); setFormError(null); setCopyNotice(null);
    const res = await onCopyPrevious();
    setCopying(false);
    if (res.error) { setFormError(res.error); return; }
    if (!res.sourceDate) { setCopyNotice('Nenhum dia anterior com equipe encontrada.'); return; }
    setCopyNotice(
      res.copiedCount > 0
        ? `${res.copiedCount} membro(s) copiado(s) de ${formatDateBr(res.sourceDate)}.`
        : `Toda a equipe de ${formatDateBr(res.sourceDate)} já está escalada hoje.`,
    );
  };

  const hasCost = profitSummary.hasCostData;
  const grossTone = hasCost ? (profitSummary.grossProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';
  const netTone = hasCost ? (profitSummary.netProfitCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]') : 'text-[#78716C]';

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Equipe do dia ${formatDateBr(dateIso)}`}>
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#F0EEE8] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#1E1916]">Equipe do dia</h2>
            <p className="text-xs text-[#5C534E]">{formatDateBr(dateIso)} · Exclusivo administrador</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Lucro bruto</p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${grossTone}`}>{hasCost ? formatCents(profitSummary.grossProfitCents) : '—'}</p>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Equipe</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#1E1916] tabular-nums">{formatCents(profitSummary.totalStaffCostCents)}</p>
            </div>
            <div className="rounded-xl bg-[#FAF9F6] p-3">
              <p className="text-[11px] font-semibold text-[#5C534E]">Lucro líquido</p>
              <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${netTone}`}>{hasCost ? formatCents(profitSummary.netProfitCents) : '—'}</p>
            </div>
          </div>

          {!hasCost && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Cadastre os custos dos ingredientes nos produtos para calcular automaticamente o lucro bruto e líquido.
            </p>
          )}

          <DailyStaffAddForm
            dateIso={dateIso} activeMembers={activeMembers} existingEntries={entries}
            onAdd={onAdd} onCopyPrevious={onCopyPrevious ? () => void handleCopyPrevious() : undefined}
            copying={copying} onError={setFormError}
          />

          {copyNotice && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">{copyNotice}</p>
          )}
          {(formError || error) && (
            <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{formError ?? error}</p>
          )}

          {loading ? (
            <p className="py-4 text-center text-xs text-[#5C534E]">Carregando escala...</p>
          ) : entries.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#5C534E]">Nenhum membro escalado neste dia.</p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#5C534E]">
                {entries.filter((e) => e.active !== false).length} ativo(s) de {entries.length} · Inativos mantêm a diária no lucro líquido.
              </p>
              <ul className="divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC]">
                {entries.map((entry) => (
                  <DailyStaffListRow
                    key={entry.id} entry={entry} onEdit={onEdit} onToggleActive={onToggleActive}
                    onRemove={onRemove} onError={setFormError}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
