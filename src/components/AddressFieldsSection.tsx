import { useEffect, useRef, useState, type RefObject } from 'react';
import { AlertCircle, Check, Loader2, MapPin, Pencil } from 'lucide-react';
import { useAddressLookup } from '@/src/hooks/useAddressLookup';
import type { AddressSuggestion } from '@/src/services/addressLookupService';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { OrderAddress } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE, formatCep, normalizeCep } from '@/src/utils/addressUtils';
import { parseReaisToCents } from '@/src/utils/currency';
import { findZoneByNeighborhood, normalizeZoneName } from '@/src/utils/zoneLookup';
import { DeliveryZoneFormModal } from './DeliveryZoneFormModal';
import { SearchableZoneSelect } from './SearchableZoneSelect';

interface AddressFieldsSectionProps {
  address: OrderAddress;
  zones: DeliveryZone[];
  selectedZoneId: string;
  customFeeText: string;
  pendingFeeZoneIds?: readonly string[];
  zoneFocusRef?: RefObject<(() => void) | null>;
  onUpdateAddress: <K extends keyof OrderAddress>(field: K, value: string) => void;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onUpdateCustomFee: (value: string) => void;
  onMarkZoneFeePending?: (zoneId: string) => void;
  onClearZoneFeePending?: (zoneId: string) => void;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
}

const INPUT_CLASS =
  'min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none';

/** Seção de endereço com ViaCEP, foco automático no Número e campo unificado de bairro/taxa. */
export function AddressFieldsSection(props: AddressFieldsSectionProps) {
  const { address, zones, selectedZoneId, customFeeText, pendingFeeZoneIds = [] } = props;
  const activeZones = zones.filter((zone) => zone.active);
  const selectedZone = zones.find((zone) => zone.id === selectedZoneId);
  const isFeePending = Boolean(
    selectedZoneId && selectedZoneId !== 'custom' && pendingFeeZoneIds.includes(selectedZoneId),
  );
  const numberInputRef = useRef<HTMLInputElement>(null);
  const zoneComboboxRef = useRef<HTMLInputElement>(null);
  const pendingFeeInputRef = useRef<HTMLInputElement>(null);
  const creatingZoneRef = useRef<string | null>(null);

  useEffect(() => {
    if (!props.zoneFocusRef) return;
    props.zoneFocusRef.current = () => {
      const target = isFeePending && pendingFeeInputRef.current ? pendingFeeInputRef.current : zoneComboboxRef.current;
      target?.focus();
      target?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    };
    return () => {
      if (props.zoneFocusRef) props.zoneFocusRef.current = null;
    };
  }, [props.zoneFocusRef, isFeePending]);
  const [zoneModal, setZoneModal] = useState<{ open: boolean; editingZone: DeliveryZone | null; initialName: string }>({
    open: false,
    editingZone: null,
    initialName: '',
  });
  const [inlineFeeText, setInlineFeeText] = useState('');
  const [inlineFeeError, setInlineFeeError] = useState<string | null>(null);
  const [savingInlineFee, setSavingInlineFee] = useState(false);

  const city = address.city || DEFAULT_CITY;
  const state = address.state || DEFAULT_STATE;
  const lookup = useAddressLookup({ city, state });

  const applySuggestion = async (item: AddressSuggestion) => {
    props.onUpdateAddress('cep', item.cep);
    props.onUpdateAddress('street', item.street);
    props.onUpdateAddress('neighborhood', item.neighborhood);
    props.onUpdateAddress('city', item.city || DEFAULT_CITY);
    props.onUpdateAddress('state', item.state || DEFAULT_STATE);
    lookup.clearSuggestions();
    setInlineFeeError(null);

    const neighborhood = item.neighborhood.trim();
    if (neighborhood) {
      const matched = findZoneByNeighborhood(zones, neighborhood);
      if (matched) {
        props.onSelectZone(matched.id, matched.neighborhood);
        window.setTimeout(() => numberInputRef.current?.focus(), 0);
        return;
      }

      if (neighborhood.length >= 2 && props.onCreateZoneInline) {
        const normalized = normalizeZoneName(neighborhood);
        if (creatingZoneRef.current !== normalized) {
          creatingZoneRef.current = normalized;
          try {
            const created = await props.onCreateZoneInline({
              neighborhood,
              feeCents: 0,
              active: true,
            });
            if (created.id) {
              props.onMarkZoneFeePending?.(created.id);
              props.onSelectZone(created.id, neighborhood);
              setInlineFeeText('');
              window.setTimeout(() => pendingFeeInputRef.current?.focus(), 0);
              return;
            }
            if (created.error) {
              setInlineFeeError(created.error);
            }
          } finally {
            creatingZoneRef.current = null;
          }
        }
      }
    }

    window.setTimeout(() => numberInputRef.current?.focus(), 0);
  };

  const handleCepChange = async (raw: string) => {
    const formatted = formatCep(raw);
    props.onUpdateAddress('cep', formatted);
    if (normalizeCep(formatted).length === 8) {
      const result = await lookup.lookupCep(formatted);
      if (result) await applySuggestion(result);
    }
  };

  const handleStreetChange = (value: string) => {
    props.onUpdateAddress('street', value);
    lookup.queryStreet(value);
  };

  const handleSaveInlineFee = async () => {
    if (!props.onSaveZone || !selectedZoneId || selectedZoneId === 'custom') return;
    const feeCents = parseReaisToCents(inlineFeeText);
    if (feeCents === null) {
      setInlineFeeError('Informe uma taxa válida (ex.: 7,00).');
      return;
    }
    const zoneName = selectedZone?.neighborhood ?? address.neighborhood.trim();
    if (zoneName.length < 2) {
      setInlineFeeError('Nome do bairro inválido.');
      return;
    }
    setSavingInlineFee(true);
    setInlineFeeError(null);
    const err = await props.onSaveZone(
      { neighborhood: zoneName, feeCents, active: selectedZone?.active ?? true },
      selectedZoneId,
    );
    setSavingInlineFee(false);
    if (err) {
      setInlineFeeError(err);
      return;
    }
    setInlineFeeText('');
    props.onClearZoneFeePending?.(selectedZoneId);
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
                    onClick={() => void applySuggestion(item)}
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

      <div className="space-y-1.5">
        <label className={`block text-xs font-semibold ${isFeePending ? 'text-red-700' : 'text-[#5C534E]'}`}>
          Bairro / Taxa de entrega *
        </label>
        <div className="flex items-center gap-2">
          <SearchableZoneSelect
            zones={zones}
            selectedZoneId={selectedZoneId}
            neighborhoodValue={address.neighborhood}
            isFeePending={isFeePending}
            pendingFeeZoneIds={pendingFeeZoneIds}
            inputRef={zoneComboboxRef}
            onSelectZone={(zoneId, neighborhoodOverride) => {
              setInlineFeeError(null);
              props.onSelectZone(zoneId, neighborhoodOverride);
            }}
            onEditZone={
              props.onSaveZone
                ? (zone) => setZoneModal({ open: true, editingZone: zone, initialName: '' })
                : undefined
            }
            onCreateZone={
              props.onSaveZone
                ? (initialName) => setZoneModal({ open: true, editingZone: null, initialName })
                : undefined
            }
          />
          {selectedZone && props.onSaveZone && (
            <button
              type="button"
              aria-label="Editar taxa do bairro selecionado"
              title={`Editar taxa de ${selectedZone.neighborhood}`}
              onClick={() => setZoneModal({ open: true, editingZone: selectedZone, initialName: '' })}
              className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                isFeePending
                  ? 'border-red-400 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-[#E6E2DC] bg-[#FAF9F6] text-[#5C534E] hover:bg-white hover:text-[#B73116]'
              }`}
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {isFeePending && props.onSaveZone && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-2.5">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-red-800">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
              Novo bairro pré-cadastrado! Informe o valor da taxa:
            </p>
            <div className="flex items-center gap-2">
              <input
                ref={pendingFeeInputRef}
                type="text"
                inputMode="decimal"
                aria-label="Valor da taxa do novo bairro"
                value={inlineFeeText}
                onChange={(e) => {
                  setInlineFeeText(e.target.value);
                  if (inlineFeeError) setInlineFeeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveInlineFee();
                  }
                }}
                placeholder="Ex.: 7,00"
                className="min-h-[40px] w-full flex-1 rounded-lg border border-red-300 bg-white px-3 font-mono text-sm text-[#1E1916] focus:border-red-600 focus:outline-none"
              />
              <button
                type="button"
                disabled={savingInlineFee}
                onClick={() => void handleSaveInlineFee()}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {savingInlineFee ? 'Salvando...' : 'Salvar taxa'}
              </button>
            </div>
            {inlineFeeError && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{inlineFeeError}</p>}
          </div>
        )}

        {!isFeePending && inlineFeeError && (
          <p role="alert" className="text-xs font-medium text-red-700">{inlineFeeError}</p>
        )}
      </div>

      {(selectedZoneId === 'custom' || (activeZones.length === 0 && !selectedZoneId)) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            maxLength={80}
            value={address.neighborhood}
            onChange={(e) => props.onUpdateAddress('neighborhood', e.target.value)}
            placeholder="Nome do bairro *"
            aria-label="Nome do bairro"
            className={INPUT_CLASS}
          />
          <input
            type="text"
            inputMode="decimal"
            value={customFeeText}
            onChange={(e) => props.onUpdateCustomFee(e.target.value)}
            placeholder="Taxa avulsa (ex.: 7,00)"
            aria-label="Taxa de entrega avulsa"
            className={INPUT_CLASS}
          />
        </div>
      )}

      <input
        type="text"
        maxLength={120}
        value={address.complement}
        onChange={(e) => props.onUpdateAddress('complement', e.target.value)}
        placeholder="Complemento / Ponto de referência (opcional)"
        className={INPUT_CLASS}
      />

      {props.onSaveZone && (
        <DeliveryZoneFormModal
          open={zoneModal.open}
          editingZone={zoneModal.editingZone}
          initialNeighborhood={zoneModal.initialName}
          onSave={props.onSaveZone}
          onCreateInline={props.onCreateZoneInline}
          onSavedZone={({ id, neighborhood }) => {
            if (id) {
              props.onClearZoneFeePending?.(id);
              props.onSelectZone(id, neighborhood);
            }
            setInlineFeeError(null);
            setInlineFeeText('');
          }}
          onClose={() => setZoneModal({ open: false, editingZone: null, initialName: '' })}
        />
      )}
    </div>
  );
}
