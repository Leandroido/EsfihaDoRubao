import { useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { ChevronDown, Pencil, Plus, Search } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';
import { normalizeZoneName } from '@/src/utils/zoneLookup';

interface SearchableZoneSelectProps {
  zones: DeliveryZone[];
  selectedZoneId: string;
  neighborhoodValue?: string;
  isFeePending?: boolean;
  pendingFeeZoneIds?: readonly string[];
  inputRef?: RefObject<HTMLInputElement | null>;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onEditZone?: (zone: DeliveryZone) => void;
  onCreateZone?: (initialName: string) => void;
}

/** Seletor unificado de bairro/taxa de entrega com busca instantânea, edição inline e cadastro rápido. */
export function SearchableZoneSelect({
  zones,
  selectedZoneId,
  neighborhoodValue = '',
  isFeePending = false,
  pendingFeeZoneIds,
  inputRef,
  onSelectZone,
  onEditZone,
  onCreateZone,
}: SearchableZoneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const pendingSet = useMemo(() => new Set(pendingFeeZoneIds ?? []), [pendingFeeZoneIds]);
  const activeZones = useMemo(() => zones.filter((zone) => zone.active), [zones]);
  const selectedZone = useMemo(
    () => activeZones.find((z) => z.id === selectedZoneId) ?? zones.find((z) => z.id === selectedZoneId),
    [activeZones, zones, selectedZoneId],
  );
  const effectiveFeePending = isFeePending || Boolean(selectedZoneId && pendingSet.has(selectedZoneId));

  const displayValue = open
    ? query
    : selectedZoneId === 'custom'
      ? neighborhoodValue.trim()
        ? `${neighborhoodValue.trim()} — Taxa avulsa`
        : 'Taxa avulsa'
      : selectedZone
        ? effectiveFeePending
          ? `${selectedZone.neighborhood} — Sem taxa`
          : `${selectedZone.neighborhood} — ${formatCents(selectedZone.feeCents)}`
        : neighborhoodValue.trim()
          ? effectiveFeePending
            ? `${neighborhoodValue.trim()} — Sem taxa`
            : neighborhoodValue.trim()
          : '';

  const trimmedQuery = query.trim();
  const normalizedQuery = normalizeZoneName(trimmedQuery);
  const hasExactMatch = useMemo(
    () => Boolean(normalizedQuery) && activeZones.some((z) => normalizeZoneName(z.neighborhood) === normalizedQuery),
    [activeZones, normalizedQuery],
  );

  const options = useMemo(() => {
    const filtered = activeZones.filter((z) => !normalizedQuery || normalizeZoneName(z.neighborhood).includes(normalizedQuery));
    const list: { id: string; label: string; meta: string; zone?: DeliveryZone; isPending?: boolean; isCreate?: boolean }[] =
      filtered.map((z) => {
        const pending = pendingSet.has(z.id);
        return {
          id: z.id,
          label: z.neighborhood,
          meta: pending ? 'Sem taxa' : formatCents(z.feeCents),
          zone: z,
          isPending: pending,
        };
      });
    list.push({ id: 'custom', label: 'Informar taxa avulsa', meta: 'Manual' });
    if (onCreateZone) {
      const showNamedCreate = trimmedQuery.length >= 2 && !hasExactMatch;
      list.push({
        id: '__create__',
        label: showNamedCreate ? `Cadastrar «${trimmedQuery}»` : 'Nova taxa / bairro',
        meta: 'Novo',
        isCreate: true,
      });
    }
    return list;
  }, [activeZones, normalizedQuery, pendingSet, onCreateZone, trimmedQuery, hasExactMatch]);

  const handleChoose = (optId: string) => {
    if (optId === '__create__') {
      const initial = trimmedQuery.length >= 2 && !hasExactMatch ? trimmedQuery : '';
      setOpen(false);
      setQuery('');
      setActiveIndex(0);
      onCreateZone?.(initial);
      return;
    }
    const zone = zones.find((z) => z.id === optId);
    onSelectZone(optId, zone?.neighborhood);
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((idx) => Math.min(options.length - 1, idx + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((idx) => Math.max(0, idx - 1));
    } else if (event.key === 'Enter' && open && options[activeIndex]) {
      event.preventDefault();
      handleChoose(options[activeIndex].id);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div className="relative flex-1 min-w-0">
      <Search className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${effectiveFeePending ? 'text-red-500' : 'text-[#78716C]'}`} />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-label="Buscar bairro ou taxa de entrega"
        aria-invalid={effectiveFeePending || undefined}
        value={displayValue}
        onFocus={() => { setOpen(true); setActiveIndex(0); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActiveIndex(0); }}
        onKeyDown={handleKeyDown}
        placeholder="Bairro / Taxa de entrega *"
        className={`min-h-[44px] w-full rounded-xl border pr-9 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:bg-white focus:outline-none ${
          effectiveFeePending
            ? 'border-red-500 bg-red-50/40 ring-2 ring-red-200 focus:border-red-600'
            : 'border-[#E6E2DC] bg-[#FAF9F6] focus:border-[#B73116]'
        }`}
      />
      <ChevronDown className={`pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 ${effectiveFeePending ? 'text-red-500' : 'text-[#78716C]'}`} />

      {open && (
        <ul role="listbox" className="absolute right-0 left-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#E6E2DC] bg-white py-1 shadow-lg">
          {options.map((opt, idx) => (
            <li key={opt.id} role="option" aria-selected={idx === activeIndex} className="flex items-center">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleChoose(opt.id)}
                className={`flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2.5 text-left text-xs ${
                  opt.isCreate
                    ? idx === activeIndex
                      ? 'bg-emerald-50 font-semibold text-emerald-800'
                      : 'border-t border-[#E6E2DC] font-semibold text-emerald-700 hover:bg-emerald-50'
                    : idx === activeIndex
                      ? 'bg-[#FDF2EE] text-[#B73116]'
                      : 'text-[#1E1916] hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                  {opt.isCreate && <Plus className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{opt.label}</span>
                </span>
                {opt.isPending ? (
                  <span className="shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                    Sem taxa
                  </span>
                ) : (
                  <span className="shrink-0 font-mono text-[#5C534E] tabular-nums">{opt.meta}</span>
                )}
              </button>
              {opt.zone && onEditZone && (
                <button
                  type="button"
                  aria-label={`Editar taxa de ${opt.zone.neighborhood}`}
                  title={`Editar taxa de ${opt.zone.neighborhood}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    onEditZone(opt.zone!);
                  }}
                  className="mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4] hover:text-[#B73116]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
