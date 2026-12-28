import type { KeyboardEvent, MutableRefObject, RefObject } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import type { AddressSuggestion } from '@/src/services/addressLookupService';

interface AddressStreetAutocompleteProps {
  street: string;
  inputClass: string;
  streetInputRef?: RefObject<HTMLInputElement | null>;
  loading: boolean;
  suggestions: AddressSuggestion[];
  highlightedIdx: number;
  suggestionRefs: MutableRefObject<Array<HTMLButtonElement | null>>;
  onStreetChange: (value: string) => void;
  onStreetKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onHighlightIndex: (idx: number) => void;
  onSelectSuggestion: (item: AddressSuggestion) => void;
  onCloseSuggestions: () => void;
}

/** Campo de rua/avenida com indicador de carregamento e lista suspensa de sugestões ViaCEP. */
export function AddressStreetAutocomplete({
  street, inputClass, streetInputRef, loading, suggestions, highlightedIdx, suggestionRefs,
  onStreetChange, onStreetKeyDown, onHighlightIndex, onSelectSuggestion, onCloseSuggestions,
}: AddressStreetAutocompleteProps) {
  return (
    <div
      className="relative sm:col-span-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onCloseSuggestions();
        }
      }}
    >
      <input
        ref={streetInputRef}
        type="text"
        maxLength={120}
        value={street}
        onChange={(e) => onStreetChange(e.target.value)}
        onKeyDown={onStreetKeyDown}
        placeholder="Rua / Avenida *"
        aria-label="Rua ou Avenida"
        aria-expanded={suggestions.length > 0}
        aria-autocomplete="list"
        aria-activedescendant={suggestions.length > 0 ? `street-suggestion-${highlightedIdx}` : undefined}
        className={`${inputClass} pr-9`}
      />
      {loading && <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-[#B73116]" />}
      {suggestions.length > 0 && (
        <ul role="listbox" aria-label="Sugestões de endereço" className="absolute right-0 left-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-[#E6E2DC] bg-white py-1 shadow-lg">
          {suggestions.map((item, idx) => {
            const isActive = idx === highlightedIdx;
            return (
              <li key={`${item.cep}-${idx}`} role="presentation">
                <button
                  ref={(el) => { suggestionRefs.current[idx] = el; }}
                  id={`street-suggestion-${idx}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isActive}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => onHighlightIndex(idx)}
                  onClick={() => onSelectSuggestion(item)}
                  className={`flex w-full items-start gap-2 px-3 py-2 text-left text-xs transition-colors ${isActive ? 'bg-[#FDF2EE] ring-1 ring-inset ring-[#B73116]/30' : 'hover:bg-[#FDF2EE]'}`}
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B73116]" />
                  <span>
                    <strong className="block text-[#1E1916]">{item.street}</strong>
                    <span className="text-[#5C534E]">
                      {item.neighborhood || 'Sem bairro'} · {item.city}/{item.state} {item.cep && `· ${item.cep}`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
