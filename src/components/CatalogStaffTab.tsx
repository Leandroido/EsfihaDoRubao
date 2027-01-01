import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { StaffMember } from '@/src/types/staff';
import { formatCents } from '@/src/utils/currency';
import { STAFF_ROLE_LABELS } from '@/src/utils/staffMath';
import { normalizeZoneName } from '@/src/utils/zoneLookup';
import { CatalogSearchInput } from './CatalogSearchInput';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogStaffTabProps {
  staffMembers: StaffMember[];
  loading: boolean;
  onCreate: () => void;
  onEdit: (member: StaffMember) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
}

/** Lista administrativa de membros da equipe com busca em tempo real, edição e exclusão. */
export function CatalogStaffTab({ staffMembers, loading, onCreate, onEdit, onToggleActive, onDelete }: CatalogStaffTabProps) {
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<StaffMember | null>(null);

  const filteredMembers = useMemo(() => {
    const term = normalizeZoneName(search);
    if (!term) return staffMembers;
    return staffMembers.filter((m) => normalizeZoneName(m.name).includes(term) || normalizeZoneName(STAFF_ROLE_LABELS[m.role]).includes(term));
  }, [staffMembers, search]);
  const pagination = useListPagination(filteredMembers, search);

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    onDelete(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-bold text-[#1E1916]">Equipe</h2>
          <p className="text-xs text-[#5C534E]">Exclusivo administrador. Cadastre esfiheiros, ajudantes, atendentes, motoboys e gerentes com diária padrão.</p>
        </div>
        <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
          <Plus className="h-4 w-4" />
          Novo membro
        </button>
      </div>

      {!loading && staffMembers.length > 0 && (
        <CatalogSearchInput value={search} onChange={setSearch} placeholder="Buscar membro por nome ou cargo..." ariaLabel="Buscar equipe" />
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">Carregando equipe...</p>
      ) : staffMembers.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum membro cadastrado ainda. Exemplo: Esfiheiro, Ajudante, Atendente, Motoboy.
        </p>
      ) : filteredMembers.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum membro encontrado para a busca.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${member.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                    {member.name}
                  </p>
                  <p className="text-xs text-[#5C534E]">
                    <span>{STAFF_ROLE_LABELS[member.role]}</span>
                    {member.defaultDailyRateCents > 0 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#1E1916] tabular-nums">
                          Diária {formatCents(member.defaultDailyRateCents)}
                        </span>
                      </>
                    )}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{member.active ? 'Ativo' : 'Inativo'}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => onEdit(member)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => onToggleActive(member.id, !member.active)} className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {member.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button type="button" aria-label={`Excluir membro ${member.name}`} title={`Excluir membro ${member.name}`} onClick={() => setPendingDelete(member)} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] px-3 text-[#962610] hover:bg-[#FDF2EE]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}

      {pendingDelete && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Excluir membro ${pendingDelete.name}`}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">Excluir {pendingDelete.name}?</h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">Essa ação remove o cadastro da equipe. Escalas de dias anteriores permanecem salvas no histórico.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setPendingDelete(null)} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
              <button type="button" onClick={handleConfirmDelete} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]">Excluir membro</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
