import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useListPagination } from '@/src/hooks/useListPagination';
import type { DeliveryRegion, DeliveryZone } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { normalizeZoneName } from '@/src/utils/zoneLookup';
import { CatalogSearchInput } from './CatalogSearchInput';
import { ListPaginationFooter } from './ListPaginationFooter';

interface CatalogZonesTabProps {
  zones: DeliveryZone[];
  isAdmin?: boolean;
  onCreate: () => void;
  onEdit: (zone: DeliveryZone) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete?: (id: string) => void;
}

const REGION_LABELS: Record<DeliveryRegion, string> = {
  centro: 'Centro', norte: 'Norte', sul: 'Sul', oeste: 'Oeste',
};

/** Lista de taxas de entrega por bairro com busca por nome ou região, edição e exclusão (admin). */
export function CatalogZonesTab({ zones, isAdmin = false, onCreate, onEdit, onToggleActive, onDelete }: CatalogZonesTabProps) {
  const [search, setSearch] = useState('');
  const [pendingDeleteZone, setPendingDeleteZone] = useState<DeliveryZone | null>(null);
  const canDelete = Boolean(isAdmin && onDelete);

  const filteredZones = useMemo(() => {
    const term = normalizeZoneName(search);
    if (!term) return zones;
    return zones.filter((zone) => {
      const regionLabel = zone.region ? REGION_LABELS[zone.region] : '';
      return normalizeZoneName(zone.neighborhood).includes(term) || normalizeZoneName(regionLabel).includes(term);
    });
  }, [zones, search]);
  const pagination = useListPagination(filteredZones, search);

  const handleConfirmDelete = () => {
    if (!pendingDeleteZone || !onDelete) return;
    onDelete(pendingDeleteZone.id);
    setPendingDeleteZone(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[#1E1916]">Taxas de entrega</h2>
        <button type="button" onClick={onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
          <Plus className="h-4 w-4" />
          Nova taxa
        </button>
      </div>

      {zones.length > 0 && (
        <CatalogSearchInput value={search} onChange={setSearch} placeholder="Buscar bairro ou região (Centro, Norte, Sul, Oeste)..." ariaLabel="Buscar taxas ou bairros" />
      )}

      {zones.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhuma taxa cadastrada ainda. Você também pode informar taxa avulsa direto no pedido.
        </p>
      ) : filteredZones.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhuma taxa encontrada para a busca.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {pagination.visibleItems.map((zone) => (
              <li key={zone.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${zone.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                    {zone.neighborhood}
                  </p>
                  <p className="text-xs text-[#5C534E]">
                    <span className="font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(zone.feeCents)}</span>
                    {zone.region && (<><span className="mx-1.5" aria-hidden="true">·</span><span>{REGION_LABELS[zone.region]}</span></>)}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{zone.active ? 'Ativo' : 'Inativo'}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => onEdit(zone)} className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => onToggleActive(zone.id, !zone.active)} className="min-h-[40px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {zone.active ? 'Desativar' : 'Ativar'}
                  </button>
                  {canDelete && (
                    <button type="button" aria-label={`Excluir taxa ${zone.neighborhood}`} title={`Excluir taxa ${zone.neighborhood}`} onClick={() => setPendingDeleteZone(zone)} className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E6E2DC] px-3 text-[#962610] hover:bg-[#FDF2EE]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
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

      {pendingDeleteZone && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Excluir taxa ${pendingDeleteZone.neighborhood}`}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">Excluir taxa de {pendingDeleteZone.neighborhood}?</h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">Essa ação remove a taxa permanentemente do cadastro. Pedidos já registrados não serão alterados.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setPendingDeleteZone(null)} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
              <button type="button" onClick={handleConfirmDelete} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]">Excluir taxa</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
