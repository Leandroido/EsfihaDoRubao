import { useRef } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { useAddressLookup } from '@/src/hooks/useAddressLookup';
import type { AddressSuggestion } from '@/src/services/addressLookupService';
import type { DeliveryZone } from '@/src/types/catalog';
import type { OrderAddress } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE, formatCep, normalizeCep } from '@/src/utils/addressUtils';
import { SearchableZoneSelect } from './SearchableZoneSelect';

interface AddressFieldsSectionProps {
  address: OrderAddress;
  zones: DeliveryZone[];
  selectedZoneId: string;
  customFeeText: string;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string) => void;
  onUpdateCustomFee: (value: string) => void;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';

/** Seção de endereço com ViaCEP, foco automático no Número e busca de bairro/taxa. */
export function AddressFieldsSection(props: AddressFieldsSectionProps) {
  const { address, zones, selectedZoneId, customFeeText } = props;
  const activeZones = zones.filter((zone) => zone.active);
  const numberInputRef = useRef<HTMLInputElement>(null);
  const city = address.city || DEFAULT_CITY;
  const state = address.state || DEFAULT_STATE;
  const lookup = useAddressLookup({ city, state });

  const applySuggestion = (item: AddressSuggestion) => {
    props.onUpdateAddress('cep', item.cep);
    props.onUpdateAddress('street', item.street);
    props.onUpdateAddress('neighborhood', item.neighborhood);
    props.onUpdateAddress('city', item.city || DEFAULT_CITY);
    props.onUpdateAddress('state', item.state || DEFAULT_STATE);
    lookup.clearSuggestions();
    window.setTimeout(() => numberInputRef.current?.focus(), 0);
  };

  const handleCepChange = async (raw: string) => {
    const formatted = formatCep(raw);
    props.onUpdateAddress('cep', formatted);
    if (normalizeCep(formatted).length === 8) {
      const result = await lookup.lookupCep(formatted);
      if (result) applySuggestion(result);
    }
  };

  const handleStreetChange = (value: string) => {
    props.onUpdateAddress('street', value);
    lookup.queryStreet(value);
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            maxLength={9}
            value={address.cep ?? ''}
            onChange={(e) => void handleCepChange(e.target.value)}
            placeholder="CEP (opcional)"
            aria-label="CEP"
            className={`${INPUT_CLASS} pr-9 font-mono`}
          />
          {lookup.loading && (
            <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-[#B73116]" />
          )}
        </div>
        <input
          type="text"
          maxLength={80}
          value={city}
          onChange={(e) => props.onUpdateAddress('city', e.target.value)}
          placeholder="Cidade"
          aria-label="Cidade"
          className={`${INPUT_CLASS} sm:col-span-2`}
        />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <input
            type="text"
            maxLength={120}
            value={address.street}
            onChange={(e) => handleStreetChange(e.target.value)}
            placeholder="Rua / Avenida *"
            aria-label="Rua ou Avenida"
            className={INPUT_CLASS}
          />
          {lookup.suggestions.length > 0 && (
            <ul className="absolute right-0 left-0 z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-[#E6E2DC] bg-white py-1 shadow-lg">
              {lookup.suggestions.map((item, idx) => (
                <li key={`${item.cep}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => applySuggestion(item)}
                    className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-[#FDF2EE]"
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
              ))}
            </ul>
          )}
        </div>
        <input
          ref={numberInputRef}
          type="text"
          maxLength={20}
          value={address.number}
          onChange={(e) => props.onUpdateAddress('number', e.target.value)}
          placeholder="Número *"
          aria-label="Número"
          className={INPUT_CLASS}
        />
      </div>

      {lookup.error && <p role="alert" className="text-xs font-medium text-[#962610]">{lookup.error}</p>}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <SearchableZoneSelect zones={zones} selectedZoneId={selectedZoneId} onSelectZone={props.onSelectZone} />
        <input type="text" maxLength={80} value={address.neighborhood} onChange={(e) => props.onUpdateAddress('neighborhood', e.target.value)} placeholder="Bairro *" className={INPUT_CLASS} />
      </div>

      {(selectedZoneId === 'custom' || activeZones.length === 0) && (
        <input type="text" inputMode="decimal" value={customFeeText} onChange={(e) => props.onUpdateCustomFee(e.target.value)} placeholder="Taxa de entrega avulsa (ex.: 7,00)" className={INPUT_CLASS} />
      )}

      <input type="text" maxLength={120} value={address.complement} onChange={(e) => props.onUpdateAddress('complement', e.target.value)} placeholder="Complemento / Ponto de referência (opcional)" className={INPUT_CLASS} />
    </div>
  );
}
