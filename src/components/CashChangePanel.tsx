import { useEffect, useRef } from 'react';
import { formatCents } from '@/src/utils/currency';

interface CashChangePanelProps {
  changeForText: string;
  changeDueCents: number;
  chargeAmountCents?: number;
  focusTrigger: number;
  onChange: (value: string) => void;
}

/** Campo de troco exibido quando a forma de pagamento selecionada é dinheiro. */
export function CashChangePanel({ changeForText, changeDueCents, chargeAmountCents, focusTrigger, onChange }: CashChangePanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusTrigger > 0) inputRef.current?.focus();
  }, [focusTrigger]);

  return (
    <div className="space-y-1.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <label htmlFor="order-change-for" className="block text-xs font-semibold text-[#5C534E]">
          Precisa de troco para? (R$)
        </label>
        {chargeAmountCents !== undefined && (
          <span className="text-[11px] font-medium text-[#5C534E]">
            Cobrar: <strong className="font-mono text-[#1E1916] tabular-nums">{formatCents(chargeAmountCents)}</strong>
          </span>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 sm:items-center">
        <input
          ref={inputRef}
          id="order-change-for"
          type="text"
          inputMode="decimal"
          value={changeForText}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ex.: 50,00 (deixe vazio se não precisar)"
          className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-white px-3 text-sm text-[#1E1916] focus:border-[#B73116] focus:outline-none"
        />
        <div className="text-right text-sm">
          <span className="text-[#5C534E]">Troco a levar: </span>
          <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(changeDueCents)}</span>
        </div>
      </div>
    </div>
  );
}
