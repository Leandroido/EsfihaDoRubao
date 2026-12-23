import { useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';
import { convertQuantity, formatConversionNumber, getAvailableUnitOptions, parsePositiveFactor } from '@/src/utils/unitConversion';

interface UnitConversionSimulatorProps {
  units: MeasurementUnit[];
  conversions: UnitConversion[];
}

/** Calculadora rápida para testar conversões diretas, inversas e encadeadas. */
export function UnitConversionSimulator({ units, conversions }: UnitConversionSimulatorProps) {
  const options = getAvailableUnitOptions(units);
  const [qtyText, setQtyText] = useState('1');
  const [fromUnit, setFromUnit] = useState(options[2]?.code ?? 'kg');
  const [toUnit, setToUnit] = useState(options[1]?.code ?? 'g');

  const qty = parsePositiveFactor(qtyText);
  const result = qty !== null ? convertQuantity(qty, fromUnit, toUnit, conversions) : null;

  return (
    <div className="rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex items-center gap-2">
        <ArrowRightLeft className="h-4 w-4 text-[#B73116]" />
        <h3 className="text-sm font-bold text-[#1E1916]">Simulador de conversão</h3>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-4 sm:items-end">
        <div>
          <label htmlFor="sim-qty" className="mb-1 block text-xs font-semibold text-[#5C534E]">Quantidade</label>
          <input id="sim-qty" type="text" inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
        </div>
        <div>
          <label htmlFor="sim-from" className="mb-1 block text-xs font-semibold text-[#5C534E]">De</label>
          <select id="sim-from" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
            {options.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="sim-to" className="mb-1 block text-xs font-semibold text-[#5C534E]">Para</label>
          <select id="sim-to" value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-2.5 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
            {options.map((u) => <option key={u.code} value={u.code}>{u.code}</option>)}
          </select>
        </div>
        <div className="flex min-h-[40px] items-center rounded-xl bg-[#FAF9F6] px-3 text-sm font-semibold text-[#1E1916]">
          {result !== null ? (
            <span className="font-mono tabular-nums">= {formatConversionNumber(result)} {toUnit}</span>
          ) : (
            <span className="text-xs font-normal text-[#78716C]">Sem regra de conversão</span>
          )}
        </div>
      </div>
    </div>
  );
}
