import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { ExpenseType } from '@/src/types/expense';
import { formatCents } from '@/src/utils/currency';
import { EXPENSE_ROLE_LABELS } from '@/src/utils/expenseMath';
import { normalizeZoneName } from '@/src/utils/zoneLookup';
import { CatalogSearchInput } from './CatalogSearchInput';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogExpensesTabProps {
  expenseTypes: ExpenseType[];
  loading: boolean;
  onCreate: () => void;
  onEdit: (expense: ExpenseType) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
}

/** Lista administrativa de tipos/beneficiários de gastos diários com busca em tempo real, edição e exclusão. */
export function CatalogExpensesTab({ expenseTypes, loading, onCreate, onEdit, onToggleActive, onDelete }: CatalogExpensesTabProps) {
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<ExpenseType | null>(null);

  const filteredExpenses = useMemo(() => {
    const term = normalizeZoneName(search);
    if (!term) return expenseTypes;
    return expenseTypes.filter((expense) => normalizeZoneName(expense.name).includes(term));
  }, [expenseTypes, search]);
  const pagination = useListPagination(filteredExpenses, search);

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    onDelete(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-bold text-[#1E1916]">Cadastro de gastos</h2>
          <p className="text-xs text-[#5C534E]">Exclusivo administrador. Cadastre motoboys, atendentes, ajudantes e outros gastos fixos ou diários.</p>
        </div>
        <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
          <Plus className="h-4 w-4" />
          Novo gasto
        </button>
      </div>

      {!loading && expenseTypes.length > 0 && (
        <CatalogSearchInput value={search} onChange={setSearch} placeholder="Buscar gasto por nome..." ariaLabel="Buscar gastos" />
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">Carregando gastos...</p>
      ) : expenseTypes.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum gasto cadastrado ainda. Exemplo: Motoboy, Atendente, Ajudante.
        </p>
      ) : filteredExpenses.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhum gasto encontrado para a busca.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((expense) => (
              <li key={expense.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${expense.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                    {expense.name}
                  </p>
                  <p className="text-xs text-[#5C534E]">
                    <span>{EXPENSE_ROLE_LABELS[expense.role]}</span>
                    {expense.defaultAmountCents > 0 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#1E1916] tabular-nums">
                          Padrão {formatCents(expense.defaultAmountCents)}
                        </span>
                      </>
                    )}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{expense.active ? 'Ativo' : 'Inativo'}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => onEdit(expense)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => onToggleActive(expense.id, !expense.active)} className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {expense.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button type="button" aria-label={`Excluir gasto ${expense.name}`} title={`Excluir gasto ${expense.name}`} onClick={() => setPendingDelete(expense)} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] px-3 text-[#962610] hover:bg-[#FDF2EE]">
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
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Excluir gasto ${pendingDelete.name}`}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">Excluir {pendingDelete.name}?</h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">Essa ação remove o cadastro de gasto. Lançamentos de dias anteriores permanecem salvos no histórico.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setPendingDelete(null)} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
              <button type="button" onClick={handleConfirmDelete} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]">Excluir gasto</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
