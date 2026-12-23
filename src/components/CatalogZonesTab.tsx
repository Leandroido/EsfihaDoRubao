import { Pencil, Plus } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';

interface CatalogZonesTabProps {
  zones: DeliveryZone[];
  onCreate: () => void;
  onEdit: (zone: DeliveryZone) => void;
  onToggleActive: (id: string, active: boolean) => void;
}

/** Lista de taxas de entrega por bairro com edição e ativação/desativação rápida. */
export function CatalogZonesTab({ zones, onCreate, onEdit, onToggleActive }: CatalogZonesTabProps) {
  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#1E1916]">Taxas de entrega</h2>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]"
        >
          <Plus className="h-4 w-4" />
          Nova taxa
        </button>
      </div>

      {zones.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhuma taxa cadastrada ainda. Você também pode informar taxa avulsa direto no pedido.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#F0EEE8]">
          {zones.map((zone) => (
            <li key={zone.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className={`text-sm font-semibold ${zone.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                  {zone.neighborhood}
                </p>
                <p className="text-xs text-[#5C534E]">
                  <span className="font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(zone.feeCents)}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{zone.active ? 'Ativo' : 'Inativo'}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(zone)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => onToggleActive(zone.id, !zone.active)}
                  className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]"
                >
                  {zone.active ? 'Desativar' : 'Ativar'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
