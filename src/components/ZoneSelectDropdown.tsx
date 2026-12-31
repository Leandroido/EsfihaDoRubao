import { useEffect, useRef } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { DeliveryZone } from '@/src/types/catalog';
import type { ZoneSelectOption } from '@/src/utils/zoneSelectOptions';

interface ZoneSelectDropdownProps {
  options: ZoneSelectOption[];
  activeIndex: number;
  onChoose: (optionId: string) => void;
  onEditZone?: (zone: DeliveryZone) => void;
}

/** Lista suspensa de bairros/taxas com destaque da opção ativa e atalho inline de edição. */
export function ZoneSelectDropdown({
  options,
  activeIndex,
  onChoose,
  onEditZone,
}: ZoneSelectDropdownProps) {
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <ul role="listbox" className="absolute right-0 left-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[#E6E2DC] bg-white py-1 shadow-lg">
      {options.map((opt, idx) => (
        <li
          key={opt.id}
          ref={(el) => { itemRefs.current[idx] = el; }}
          role="option"
          aria-selected={idx === activeIndex}
          className="flex items-center"
        >
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChoose(opt.id)}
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
              tabIndex={-1}
              aria-label={`Editar taxa de ${opt.zone.neighborhood}`}
              title={`Editar taxa de ${opt.zone.neighborhood}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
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
  );
}
