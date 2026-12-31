import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import { findZoneByNeighborhood } from '@/src/utils/zoneLookup';
import { buildZoneSelectOptions, formatSelectedZoneDisplay, getCreateZoneInitialName } from '@/src/utils/zoneSelectOptions';
import { ZoneSelectDropdown } from './ZoneSelectDropdown';

interface SearchableZoneSelectProps {
  zones: DeliveryZone[];
  selectedZoneId: string;
  neighborhoodValue?: string;
  isFeePending?: boolean;
  pendingFeeZoneIds?: readonly string[];
  inputRef?: RefObject<HTMLInputElement | null>;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onUpdateNeighborhood?: (value: string) => void;
  onEditZone?: (zone: DeliveryZone) => void;
  onCreateZone?: (initialName: string) => void;
  onAdvanceAfterSelect?: () => void;
}

/** Seletor unificado de bairro/taxa de entrega com busca instantânea e navegação completa por teclado. */
export function SearchableZoneSelect({
  zones, selectedZoneId, neighborhoodValue = '', isFeePending = false, pendingFeeZoneIds,
  inputRef, onSelectZone, onUpdateNeighborhood, onEditZone, onCreateZone, onAdvanceAfterSelect,
}: SearchableZoneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const resolvedRef = inputRef ?? fallbackRef;
  const queryRef = useRef(query);
  queryRef.current = query;
  const focusedSeedRef = useRef('');
  const pendingSelectRef = useRef(false);
  const preserveMouseSelectionRef = useRef(false);
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => () => { if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current); }, []);
  useLayoutEffect(() => {
    if (!open || !pendingSelectRef.current) return;
    pendingSelectRef.current = false;
    resolvedRef.current?.select();
  }, [open, query, resolvedRef]);

  const pendingSet = useMemo(() => new Set(pendingFeeZoneIds ?? []), [pendingFeeZoneIds]);
  const activeZones = useMemo(() => zones.filter((zone) => zone.active), [zones]);
  const selectedZone = useMemo(
    () => activeZones.find((z) => z.id === selectedZoneId) ?? zones.find((z) => z.id === selectedZoneId),
    [activeZones, zones, selectedZoneId],
  );
  const effectiveFeePending = (isFeePending || Boolean(selectedZoneId && pendingSet.has(selectedZoneId)))
    && (!selectedZone || selectedZone.feeCents === 0);
  const displayValue = formatSelectedZoneDisplay(open, query, selectedZoneId, selectedZone, neighborhoodValue, effectiveFeePending);
  const options = useMemo(
    () => buildZoneSelectOptions(activeZones, query, pendingSet, Boolean(onCreateZone)),
    [activeZones, query, pendingSet, onCreateZone],
  );
  const safeActiveIndex = Math.min(activeIndex, Math.max(0, options.length - 1));

  const resetDropdown = () => {
    queryRef.current = '';
    setOpen(false); setQuery(''); setActiveIndex(0);
  };

  const handleChoose = (optId: string, advanceFocus = false) => {
    if (optId === '__create__') {
      const initial = getCreateZoneInitialName(activeZones, query);
      resetDropdown();
      onCreateZone?.(initial);
      return;
    }
    const zone = zones.find((z) => z.id === optId);
    onSelectZone(optId, zone?.neighborhood);
    resetDropdown();
    if (advanceFocus && optId !== 'custom' && (!pendingSet.has(optId) || (zone && zone.feeCents > 0))) onAdvanceAfterSelect?.();
  };

  const handleChange = (value: string) => {
    if (document.activeElement !== resolvedRef.current) {
      const matched = findZoneByNeighborhood(activeZones, value) ?? findZoneByNeighborhood(zones, value);
      if (matched) onSelectZone(matched.id, matched.neighborhood);
      else onUpdateNeighborhood?.(value.trim());
      resetDropdown();
      return;
    }
    queryRef.current = value;
    setQuery(value); setOpen(true); setActiveIndex(0);
  };

  const handleBlur = () => {
    blurTimerRef.current = window.setTimeout(() => {
      const typed = queryRef.current.trim();
      if (typed && typed !== focusedSeedRef.current) {
        const matched = findZoneByNeighborhood(activeZones, typed) ?? findZoneByNeighborhood(zones, typed);
        if (matched) onSelectZone(matched.id, matched.neighborhood);
      }
      resetDropdown();
    }, 150);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter')) { event.preventDefault(); setOpen(true); return; }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((idx) => Math.min(options.length - 1, idx + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((idx) => Math.max(0, idx - 1)); }
    else if (event.key === 'Enter' && open && options[safeActiveIndex]) { event.preventDefault(); handleChoose(options[safeActiveIndex].id, true); }
    else if (event.key === 'Escape') { event.preventDefault(); resetDropdown(); }
  };

  const openWithSeed = (target?: HTMLInputElement | null) => {
    if (blurTimerRef.current !== null) { window.clearTimeout(blurTimerRef.current); blurTimerRef.current = null; }
    const seed = selectedZone?.neighborhood ?? neighborhoodValue.trim();
    focusedSeedRef.current = seed;
    queryRef.current = seed;
    pendingSelectRef.current = true;
    setQuery(seed); setOpen(true); setActiveIndex(0);
    target?.select();
  };

  return (
    <div className="relative flex-1 min-w-0">
      <Search className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${effectiveFeePending ? 'text-red-500' : 'text-[#78716C]'}`} />
      <input
        ref={resolvedRef} type="text" role="combobox" aria-expanded={open}
        aria-label="Buscar bairro ou taxa de entrega" aria-invalid={effectiveFeePending || undefined}
        value={displayValue}
        onMouseDown={() => { preserveMouseSelectionRef.current = document.activeElement !== resolvedRef.current || !open; }}
        onMouseUp={(e) => { if (preserveMouseSelectionRef.current) { preserveMouseSelectionRef.current = false; e.preventDefault(); resolvedRef.current?.select(); } }}
        onClick={(e) => { if (!open) openWithSeed(e.currentTarget); }}
        onFocus={(e) => openWithSeed(e.currentTarget)}
        onBlur={handleBlur} onChange={(e) => handleChange(e.target.value)} onKeyDown={handleKeyDown}
        placeholder="Bairro / Taxa de entrega *"
        className={`min-h-[44px] w-full rounded-xl border pr-9 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:bg-white focus:outline-none ${
          effectiveFeePending ? 'border-red-500 bg-red-50/40 ring-2 ring-red-200 focus:border-red-600' : 'border-[#E6E2DC] bg-[#FAF9F6] focus:border-[#B73116]'
        }`}
      />
      <ChevronDown className={`pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 ${effectiveFeePending ? 'text-red-500' : 'text-[#78716C]'}`} />
      {open && (
        <ZoneSelectDropdown
          options={options} activeIndex={safeActiveIndex} onChoose={(id) => handleChoose(id, false)}
          onEditZone={onEditZone ? (zone) => { setOpen(false); onEditZone(zone); } : undefined}
        />
      )}
    </div>
  );
}
