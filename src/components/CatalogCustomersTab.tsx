import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { CustomerRecord } from '@/src/types/customer';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';
import { CatalogCustomerListItem } from './CatalogCustomerListItem';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogCustomersTabProps {
  customers: CustomerRecord[];
  loading?: boolean;
  isAdmin?: boolean;
  onCreate: () => void;
  onEdit: (customer: CustomerRecord) => void;
  onDelete?: (phoneKey: string) => void;
}

/** Lista de clientes cadastrados com referência por telefone, busca rápida, edição de nome e exclusão (admin). */
export function CatalogCustomersTab({
  customers,
  loading = false,
  isAdmin = false,
  onCreate,
  onEdit,
  onDelete,
}: CatalogCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<CustomerRecord | null>(null);
  const canDelete = Boolean(isAdmin && onDelete);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const digits = normalizePhoneDigits(search);
    if (!term && !digits) return customers;
    return customers.filter((customer) => {
      const nameMatch = customer.name.toLowerCase().includes(term);
      const phoneMatch = digits ? customer.phoneKey.includes(digits) : customer.phone.toLowerCase().includes(term);
      const streetMatch = customer.address.street.toLowerCase().includes(term);
      return nameMatch || phoneMatch || streetMatch;
    });
  }, [customers, search]);
  const pagination = useListPagination(filtered, search);

  const handleConfirmDelete = () => {
    if (!pendingDelete || !onDelete) return;
    onDelete(pendingDelete.phoneKey);
    setPendingDelete(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#1E1916]">Clientes</h2>
          <p className="text-xs text-[#5C534E]">
            Referência pelo número de telefone. O nome cadastrado aqui é mantido fixo em pedidos a prazo.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]"
        >
          <Plus className="h-4 w-4" />
          Novo cliente
        </button>
      </div>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou telefone..."
          aria-label="Buscar clientes"
          className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-3 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">Carregando clientes...</p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          {customers.length === 0
            ? 'Nenhum cliente cadastrado ainda.'
            : 'Nenhum cliente encontrado para a busca informada.'}
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((customer) => (
              <CatalogCustomerListItem
                key={customer.phoneKey} customer={customer} canDelete={canDelete}
                onEdit={onEdit} onRequestDelete={setPendingDelete}
              />
            ))}
          </ul>
          <ListPaginationFooter
            shownCount={pagination.shownCount} totalCount={pagination.totalCount} remainingCount={pagination.remainingCount}
            pageSize={pagination.pageSize} onLoadMore={pagination.loadMore} onShowAll={pagination.showAll}
          />
        </>
      )}

      {pendingDelete && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Excluir cliente ${pendingDelete.name || pendingDelete.phone}`}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">
              Excluir {pendingDelete.name || pendingDelete.phone}?
            </h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">
              Essa ação remove o cadastro permanentemente. Pedidos já registrados não serão alterados.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]"
              >
                Excluir cliente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
