import { useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import type { OrderAddress, PaymentMethod } from '@/src/types/order';
import { buildRouteShareText } from '@/src/utils/addressUtils';
import { copyTextToClipboard } from '@/src/utils/clipboard';

interface CopyRouteLinkButtonProps {
  address: OrderAddress;
  customerName?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  compact?: boolean;
  className?: string;
}

/** Botão para copiar nome, pagamento, endereço, observações e links separados para Google Maps e Waze. */
export function CopyRouteLinkButton({
  address,
  customerName,
  paymentMethod,
  notes,
  compact = false,
  className = '',
}: CopyRouteLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const shareText = buildRouteShareText(address, { customerName, paymentMethod, notes });

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(shareText);
    if (ok) {
      setCopied(true);
      setShowFallback(false);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    setShowFallback(true);
  };

  const label = copied
    ? (compact ? 'Copiado!' : 'Link copiado!')
    : (compact ? 'Maps/Waze' : 'Copiar link Maps/Waze');

  return (
    <>
      <button
        type="button"
        aria-label="Copiar link Maps/Waze"
        title="Copiar link Maps/Waze"
        onClick={() => void handleCopy()}
        className={`inline-flex ${compact ? 'min-h-[36px] min-w-0 flex-1 whitespace-nowrap px-2' : 'min-h-[40px] px-3'} items-center justify-center gap-1 rounded-xl border border-[#E6E2DC] bg-white text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#FAF9F6] ${className}`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
        ) : (
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[#B73116]" />
        )}
        <span className="truncate">{label}</span>
      </button>
      {showFallback && (
        <textarea
          readOnly
          rows={6}
          value={shareText}
          aria-label="Links do endereço para Maps e Waze"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-lg border border-[#E6E2DC] bg-white p-2 text-xs text-[#44403C] focus:outline-none"
        />
      )}
    </>
  );
}
