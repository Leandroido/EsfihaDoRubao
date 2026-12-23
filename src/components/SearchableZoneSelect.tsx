import { useMemo, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import { formatCents } from '@/src/utils/currency';

interface SearchableZoneSelectProps {
  zones: DeliveryZone[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
}

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Seletor de bairro/taxa de entrega com busca instantânea e navegação por teclado. */
export function SearchableZoneSelect({ zones, selectedZoneId, onSelectZone }: SearchableZoneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const activeZones = useMemo(() => zones.filter((zone) => zone.active), [zones]);
  const selectedZone = activeZones.find((z) => z.id === selectedZoneId);
  const displayValue = open
    ? query
    : selectedZoneId === 'custom'
      ? 'Taxa avulsa'
      : selectedZone
        ? `${selectedZone.neighborhood} — ${formatCents(selectedZone.feeCents)}`
        : '';

  const options = useMemo(() => {
    const term = normalizeText(query);
    const filtered = activeZones.filter((z) => !term || normalizeText(z.neighborhood).includes(term));
    return [
      ...filtered.map((z) => ({ id: z.id, label: z.neighborhood, meta: formatCents(z.feeCents) })),
      { id: 'custom', label: 'Informar taxa avulsa', meta: 'Manual' },
    ];
  }, [activeZones, query]);

  const handleChoose = (id: string) => {
    onSelectZone(id);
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
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-label="Buscar bairro ou taxa de entrega"
        value={displayValue}
        onFocus={() => { setOpen(true); setActiveIndex(0); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActiveIndex(0); }}
        onKeyDown={handleKeyDown}
        placeholder="Buscar bairro / taxa..."
        className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-9 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none"
      />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" />

      {open && (
        <ul role="listbox" className="absolute right-0 left-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-[#E6E2DC] bg-white py-1 shadow-lg">
          {options.map((opt, idx) => (
            <li key={opt.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleChoose(opt.id)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs ${
                  idx === activeIndex ? 'bg-[#FDF2EE] text-[#B73116]' : 'text-[#1E1916] hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="truncate font-semibold">{opt.label}</span>
                <span className="shrink-0 font-mono text-[#5C534E] tabular-nums">{opt.meta}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
