import { useState, type RefObject } from 'react';
import { AlertCircle, Check, Pencil } from 'lucide-react';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import { parseReaisToCents } from '@/src/utils/currency';
import { SearchableZoneSelect } from './SearchableZoneSelect';

interface AddressZoneFieldProps {
  zones: DeliveryZone[];
  selectedZone?: DeliveryZone;
  selectedZoneId: string;
  neighborhood: string;
  customFeeText: string;
  isFeePending: boolean;
  isCustomZoneMode: boolean;
  pendingFeeZoneIds: readonly string[];
  inputClass: string;
  zoneComboboxRef: RefObject<HTMLInputElement | null>;
  pendingFeeInputRef: RefObject<HTMLInputElement | null>;
  inlineFeeText: string;
  inlineFeeError: string | null;
  onChangeInlineFeeText: (value: string) => void;
  onChangeInlineFeeError: (value: string | null) => void;
  onSelectZone: (zoneId: string, neighborhoodOverride?: string) => void;
  onUpdateNeighborhood: (value: string) => void;
  onUpdateCustomFee: (value: string) => void;
  onOpenZoneModal: (editingZone: DeliveryZone | null, initialName: string) => void;
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onClearZoneFeePending?: (zoneId: string) => void;
  onAdvanceAfterSelect?: () => void;
}

/** Campo unificado de bairro/taxa, edição inline de novo bairro pré-cadastrado e modo taxa avulsa. */
export function AddressZoneField(props: AddressZoneFieldProps) {
  const {
    zones, selectedZone, selectedZoneId, neighborhood, customFeeText, isFeePending, isCustomZoneMode,
    pendingFeeZoneIds, inputClass, zoneComboboxRef, pendingFeeInputRef, inlineFeeText, inlineFeeError,
  } = props;
  const [savingInlineFee, setSavingInlineFee] = useState(false);

  const handleSaveInlineFee = async () => {
    if (!props.onSaveZone || !selectedZoneId || selectedZoneId === 'custom') return;
    const feeCents = parseReaisToCents(inlineFeeText);
    if (feeCents === null) { props.onChangeInlineFeeError('Informe uma taxa válida (ex.: 7,00).'); return; }
    const zoneName = selectedZone?.neighborhood ?? neighborhood.trim();
    if (zoneName.length < 2) { props.onChangeInlineFeeError('Nome do bairro inválido.'); return; }
    setSavingInlineFee(true);
    props.onChangeInlineFeeError(null);
    const err = await props.onSaveZone({ neighborhood: zoneName, feeCents, active: selectedZone?.active ?? true }, selectedZoneId);
    setSavingInlineFee(false);
    if (err) { props.onChangeInlineFeeError(err); return; }
    props.onChangeInlineFeeText('');
    props.onClearZoneFeePending?.(selectedZoneId);
  };

  return (
    <>
      <div className="space-y-1.5">
        <label className={`block text-xs font-semibold ${isFeePending ? 'text-red-700' : 'text-[#5C534E]'}`}>
          Bairro / Taxa de entrega *
        </label>
        <div className="flex items-center gap-2">
          <SearchableZoneSelect
            zones={zones} selectedZoneId={selectedZoneId} neighborhoodValue={neighborhood}
            isFeePending={isFeePending} pendingFeeZoneIds={pendingFeeZoneIds} inputRef={zoneComboboxRef}
            onSelectZone={(zoneId, override) => { props.onChangeInlineFeeError(null); props.onSelectZone(zoneId, override); }}
            onUpdateNeighborhood={props.onUpdateNeighborhood}
            onEditZone={props.onSaveZone ? (zone) => props.onOpenZoneModal(zone, '') : undefined}
            onCreateZone={props.onSaveZone ? (initialName) => props.onOpenZoneModal(null, initialName) : undefined}
            onAdvanceAfterSelect={props.onAdvanceAfterSelect}
          />
          {selectedZone && props.onSaveZone && (
            <button
              type="button" aria-label="Editar taxa do bairro selecionado" title={`Editar taxa de ${selectedZone.neighborhood}`}
              onClick={() => props.onOpenZoneModal(selectedZone, '')}
              className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${isFeePending ? 'border-red-400 bg-red-50 text-red-700 hover:bg-red-100' : 'border-[#E6E2DC] bg-[#FAF9F6] text-[#5C534E] hover:bg-white hover:text-[#B73116]'}`}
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
                ref={pendingFeeInputRef} type="text" inputMode="decimal" aria-label="Valor da taxa do novo bairro"
                value={inlineFeeText}
                onChange={(e) => { props.onChangeInlineFeeText(e.target.value); if (inlineFeeError) props.onChangeInlineFeeError(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleSaveInlineFee(); } }}
                placeholder="Ex.: 7,00"
                className="min-h-[40px] w-full flex-1 rounded-lg border border-red-300 bg-white px-3 font-mono text-sm text-[#1E1916] focus:border-red-600 focus:outline-none"
              />
              <button
                type="button" disabled={savingInlineFee} onClick={() => void handleSaveInlineFee()}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {savingInlineFee ? 'Salvando...' : 'Salvar taxa'}
              </button>
            </div>
            {inlineFeeError && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{inlineFeeError}</p>}
          </div>
        )}
        {!isFeePending && inlineFeeError && <p role="alert" className="text-xs font-medium text-red-700">{inlineFeeError}</p>}
      </div>

      {isCustomZoneMode && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <input type="text" maxLength={80} value={neighborhood} onChange={(e) => props.onUpdateNeighborhood(e.target.value)} placeholder="Nome do bairro *" aria-label="Nome do bairro" className={inputClass} />
          <input type="text" inputMode="decimal" value={customFeeText} onChange={(e) => props.onUpdateCustomFee(e.target.value)} placeholder="Taxa avulsa (ex.: 7,00)" aria-label="Taxa de entrega avulsa" className={inputClass} />
        </div>
      )}
    </>
  );
}
