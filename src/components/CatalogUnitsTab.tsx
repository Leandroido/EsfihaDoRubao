import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import { formatConversionNumber } from '@/src/utils/unitConversion';
import { UnitConversionSimulator } from './UnitConversionSimulator';

interface CatalogUnitsTabProps {
  units: MeasurementUnit[];
  conversions: UnitConversion[];
  isAdmin: boolean;
  seeding: boolean;
  error: string | null;
  onCreateUnit: () => void;
  onEditUnit: (unit: MeasurementUnit) => void;
  onToggleUnitActive: (id: string, active: boolean) => void;
  onDeleteUnit: (id: string) => void;
  onCreateConversion: () => void;
  onEditConversion: (conversion: UnitConversion) => void;
  onToggleConversionActive: (id: string, active: boolean) => void;
  onDeleteConversion: (id: string) => void;
  onSeedDefaults: () => void;
}

/** Aba de gestão de unidades de medida, regras de conversão e simulador rápido. */
export function CatalogUnitsTab(props: CatalogUnitsTabProps) {
  const { units, conversions, isAdmin, seeding, error } = props;
  const isEmpty = units.length === 0 && conversions.length === 0;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-4 py-3 text-sm font-medium text-[#962610]">{error}</p>}

      {isEmpty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E2DC] bg-[#FDF2EE]/60 p-4">
          <p className="text-sm text-[#1E1916]">Deseja carregar as unidades básicas (un, g, kg, ml, l) e conversões (1kg=1000g, 1l=1000ml)?</p>
          <button type="button" disabled={seeding} onClick={props.onSeedDefaults} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
            <Sparkles className="h-4 w-4" />
            {seeding ? 'Carregando...' : 'Carregar padrões'}
          </button>
        </div>
      )}

      <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-base font-bold text-[#1E1916]">Unidades de medida</h2>
          <button type="button" onClick={props.onCreateUnit} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
            <Plus className="h-4 w-4" />
            Nova unidade
          </button>
        </div>

        {units.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5C534E]">Nenhuma unidade cadastrada ainda.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {units.map((unit) => (
              <li key={unit.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${unit.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                    {unit.name} <span className="font-mono text-xs text-[#5C534E]">({unit.code})</span>
                  </p>
                  <p className="text-xs text-[#5C534E]">{unit.active ? 'Ativa' : 'Inativa'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => props.onEditUnit(unit)} className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => props.onToggleUnitActive(unit.id, !unit.active)} className="min-h-[38px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {unit.active ? 'Desativar' : 'Ativar'}
                  </button>
                  {isAdmin && (
                    <button type="button" aria-label={`Excluir unidade ${unit.code}`} onClick={() => props.onDeleteUnit(unit.id)} className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E6E2DC] px-2.5 text-[#962610] hover:bg-[#FDF2EE]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-base font-bold text-[#1E1916]">Conversões</h2>
          <button type="button" onClick={props.onCreateConversion} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E1916] px-3.5 text-xs font-semibold text-white hover:bg-[#44403C]">
            <Plus className="h-4 w-4" />
            Nova conversão
          </button>
        </div>

        {conversions.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5C534E]">Nenhuma conversão cadastrada ainda. Ex.: 1 kg = 1000 g.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#F0EEE8]">
            {conversions.map((conv) => (
              <li key={conv.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className={`font-mono text-sm font-semibold tabular-nums ${conv.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                    1 {conv.fromUnit} = {formatConversionNumber(conv.factor)} {conv.toUnit}
                  </p>
                  <p className="text-xs text-[#5C534E]">{conv.active ? 'Ativa' : 'Inativa'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => props.onEditConversion(conv)} className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => props.onToggleConversionActive(conv.id, !conv.active)} className="min-h-[38px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                    {conv.active ? 'Desativar' : 'Ativar'}
                  </button>
                  {isAdmin && (
                    <button type="button" aria-label={`Excluir conversão ${conv.fromUnit} para ${conv.toUnit}`} onClick={() => props.onDeleteConversion(conv.id)} className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E6E2DC] px-2.5 text-[#962610] hover:bg-[#FDF2EE]">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <UnitConversionSimulator units={units} conversions={conversions} />
    </div>
  );
}
