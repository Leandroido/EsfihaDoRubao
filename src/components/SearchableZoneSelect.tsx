import { useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import {
  buildZoneSelectOptions,
  formatSelectedZoneDisplay,
  getCreateZoneInitialName,
} from '@/src/utils/zoneSelectOptions';
import { ZoneSelectDropdown } from './ZoneSelectDropdown';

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

  const displayValue = formatSelectedZoneDisplay(
    open, query, selectedZoneId, selectedZone, neighborhoodValue, effectiveFeePending,
  );
  const options = useMemo(
    () => buildZoneSelectOptions(activeZones, query, pendingSet, Boolean(onCreateZone)),
    [activeZones, query, pendingSet, onCreateZone],
  );

  const handleChoose = (optId: string) => {
    if (optId === '__create__') {
      const initial = getCreateZoneInitialName(activeZones, query);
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
        ref={inputRef} type="text" role="combobox" aria-expanded={open}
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
        <ZoneSelectDropdown
          options={options}
          activeIndex={activeIndex}
          onChoose={handleChoose}
          onEditZone={onEditZone ? (zone) => { setOpen(false); onEditZone(zone); } : undefined}
        />
      )}
    </div>
  );
}
