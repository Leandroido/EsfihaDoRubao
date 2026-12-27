import { Pencil, Phone, Trash2 } from 'lucide-react';
import type { CustomerRecord } from '@/src/types/customer';

interface CatalogCustomerListItemProps {
  customer: CustomerRecord;
  canDelete: boolean;
  onEdit: (customer: CustomerRecord) => void;
  onRequestDelete: (customer: CustomerRecord) => void;
}

/** Item da lista de clientes cadastrados com telefone, endereço e botões de editar/excluir. */
export function CatalogCustomerListItem({
  customer,
  canDelete,
  onEdit,
  onRequestDelete,
}: CatalogCustomerListItemProps) {
  const addrSummary = [
    customer.address.street,
    customer.address.number,
    customer.address.neighborhood,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#1E1916]">
          {customer.name || 'Sem nome'}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C534E]">
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#1E1916] tabular-nums">
            <Phone className="h-3 w-3 text-[#78716C]" />
            {customer.phone}
          </span>
          {addrSummary && <span className="truncate">· {addrSummary}</span>}
        </p>
        {customer.deliveryNotes && (
          <p className="mt-0.5 text-xs font-medium text-amber-800">
            Obs. fixa: {customer.deliveryNotes}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => onEdit(customer)}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
        >
          <Pencil className="h-3.5 w-3.5" />
          Editar
        </button>
        {canDelete && (
          <button
            type="button"
            aria-label={`Excluir cliente ${customer.name || customer.phone}`}
            title={`Excluir cliente ${customer.name || customer.phone}`}
            onClick={() => onRequestDelete(customer)}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] px-3 text-[#962610] hover:bg-[#FDF2EE]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </li>
  );
}
