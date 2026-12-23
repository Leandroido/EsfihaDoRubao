import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { buildWhatsappOrderSummary, type WhatsappSummaryInput } from '@/src/utils/whatsappSummary';

interface WhatsappSummaryButtonProps {
  summaryInput: WhatsappSummaryInput;
  compact?: boolean;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for restricted clipboard permissions
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

/** Botão para copiar o resumo completo do pedido formatado para WhatsApp. */
export function WhatsappSummaryButton({ summaryInput, compact = false }: WhatsappSummaryButtonProps) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const summaryText = buildWhatsappOrderSummary(summaryInput);
  const missingPixKey = summaryInput.paymentMethod === 'pix' && !summaryInput.pixKey?.trim();

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(summaryText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    setShowPreview(true);
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#FAF9F6]"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />}
        {copied ? 'Resumo copiado!' : 'Copiar resumo para WhatsApp'}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E1916]">
          <MessageCircle className="h-4 w-4 text-emerald-700" />
          <span>Resumo para WhatsApp</span>
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1E1916] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#44403C]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Resumo copiado!' : 'Copiar resumo para WhatsApp'}
        </button>
      </div>

      {missingPixKey && (
        <p className="mt-2 text-[11px] text-[#5C534E]">
          Configure a chave Pix em <strong>Configurações</strong> para incluí-la no resumo.
        </p>
      )}

      {showPreview && (
        <textarea
          readOnly
          rows={5}
          value={summaryText}
          aria-label="Texto do resumo para WhatsApp"
          onFocus={(e) => e.currentTarget.select()}
          className="mt-2 w-full rounded-lg border border-[#E6E2DC] bg-white p-2 text-xs text-[#44403C] focus:outline-none"
        />
      )}
    </div>
  );
}
