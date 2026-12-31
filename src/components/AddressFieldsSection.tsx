import { useEffect, useRef, useState, type RefObject } from 'react';
import { useStreetSuggestionSelect } from '@/src/hooks/useStreetSuggestionSelect';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { OrderAddress } from '@/src/types/order';
import { DEFAULT_CITY, DEFAULT_STATE } from '@/src/utils/addressUtils';
import { AddressStreetAutocomplete } from './AddressStreetAutocomplete';
import { AddressZoneField } from './AddressZoneField';
import { DeliveryZoneFormModal } from './DeliveryZoneFormModal';

interface AddressFieldsSectionProps {
  address: OrderAddress;
  zones: DeliveryZone[];
  selectedZoneId: string;
  customFeeText: string;
  pendingFeeZoneIds?: readonly string[];
  streetInputRef?: RefObject<HTMLInputElement | null>;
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
    selectedZoneId && selectedZoneId !== 'custom' && pendingFeeZoneIds.includes(selectedZoneId) && (!selectedZone || selectedZone.feeCents === 0),
  );
  const isCustomZoneMode = selectedZoneId === 'custom' || (activeZones.length === 0 && !selectedZoneId);
  const isFeeFilled = isCustomZoneMode ? Boolean(address.neighborhood.trim() && customFeeText.trim()) : Boolean(selectedZone && !isFeePending);
  const numberInputRef = useRef<HTMLInputElement>(null);
  const zoneComboboxRef = useRef<HTMLInputElement>(null);
  const pendingFeeInputRef = useRef<HTMLInputElement>(null);
  const complementInputRef = useRef<HTMLInputElement>(null);
  const [zoneModal, setZoneModal] = useState<{ open: boolean; editingZone: DeliveryZone | null; initialName: string }>({ open: false, editingZone: null, initialName: '' });
  const [inlineFeeText, setInlineFeeText] = useState('');
  const [inlineFeeError, setInlineFeeError] = useState<string | null>(null);

  useEffect(() => {
    if (!props.zoneFocusRef) return;
    props.zoneFocusRef.current = () => {
      const target = isFeePending && pendingFeeInputRef.current ? pendingFeeInputRef.current : zoneComboboxRef.current;
      target?.focus();
      target?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    };
    return () => { if (props.zoneFocusRef) props.zoneFocusRef.current = null; };
  }, [props.zoneFocusRef, isFeePending]);

  const streetLookup = useStreetSuggestionSelect({
    city: address.city || DEFAULT_CITY, state: address.state || DEFAULT_STATE, zones, numberInputRef,
    onUpdateAddress: props.onUpdateAddress, onSelectZone: props.onSelectZone,
    onMarkZoneFeePending: props.onMarkZoneFeePending, onCreateZoneInline: props.onCreateZoneInline,
    onClearInlineFeeError: () => setInlineFeeError(null), onInlineFeeError: setInlineFeeError,
    onInlineZoneCreated: () => setInlineFeeText(''),
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-3">
        <AddressStreetAutocomplete
          street={address.street} inputClass={INPUT_CLASS} streetInputRef={props.streetInputRef}
          loading={streetLookup.loading} suggestions={streetLookup.suggestions} highlightedIdx={streetLookup.highlightedIdx}
          suggestionRefs={streetLookup.suggestionRefs} onStreetChange={streetLookup.handleStreetChange}
          onStreetKeyDown={streetLookup.handleStreetKeyDown} onHighlightIndex={streetLookup.setHighlightedIdx}
          onSelectSuggestion={(item) => void streetLookup.applySuggestion(item)}
          onCloseSuggestions={streetLookup.clearSuggestions}
        />
        <input
          ref={numberInputRef} type="text" maxLength={20} value={address.number}
          onChange={(e) => props.onUpdateAddress('number', e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Tab' || e.shiftKey) return;
            const target = isFeePending && pendingFeeInputRef.current ? pendingFeeInputRef.current : isFeeFilled ? complementInputRef.current : null;
            if (!target) return;
            e.preventDefault();
            target.focus();
            target.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          }}
          placeholder="Número *" aria-label="Número" className={INPUT_CLASS}
        />
      </div>

      {streetLookup.error && <p role="alert" className="text-xs font-medium text-[#962610]">{streetLookup.error}</p>}

      <AddressZoneField
        zones={zones} selectedZone={selectedZone} selectedZoneId={selectedZoneId} neighborhood={address.neighborhood}
        customFeeText={customFeeText} isFeePending={isFeePending} isCustomZoneMode={isCustomZoneMode}
        pendingFeeZoneIds={pendingFeeZoneIds} inputClass={INPUT_CLASS} zoneComboboxRef={zoneComboboxRef}
        pendingFeeInputRef={pendingFeeInputRef} inlineFeeText={inlineFeeText} inlineFeeError={inlineFeeError}
        onChangeInlineFeeText={setInlineFeeText} onChangeInlineFeeError={setInlineFeeError}
        onSelectZone={props.onSelectZone} onUpdateNeighborhood={(v) => props.onUpdateAddress('neighborhood', v)}
        onUpdateCustomFee={props.onUpdateCustomFee}
        onOpenZoneModal={(editingZone, initialName) => setZoneModal({ open: true, editingZone, initialName })}
        onSaveZone={props.onSaveZone} onClearZoneFeePending={props.onClearZoneFeePending}
        onAdvanceAfterSelect={() => { complementInputRef.current?.focus(); complementInputRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }}
      />

      <input
        ref={complementInputRef} type="text" maxLength={120} value={address.complement}
        onChange={(e) => props.onUpdateAddress('complement', e.target.value)}
        placeholder="Complemento / Ponto de referência (opcional)" className={INPUT_CLASS}
      />

      {props.onSaveZone && (
        <DeliveryZoneFormModal
          open={zoneModal.open} editingZone={zoneModal.editingZone} initialNeighborhood={zoneModal.initialName}
          onSave={props.onSaveZone} onCreateInline={props.onCreateZoneInline}
          onSavedZone={({ id, neighborhood }) => {
            if (id) { props.onClearZoneFeePending?.(id); props.onSelectZone(id, neighborhood); }
            setInlineFeeError(null);
            setInlineFeeText('');
          }}
          onClose={() => setZoneModal({ open: false, editingZone: null, initialName: '' })}
        />
      )}
    </div>
  );
}
