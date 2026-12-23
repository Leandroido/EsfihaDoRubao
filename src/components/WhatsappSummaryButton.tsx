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

/** Botões para copiar o resumo do pedido para WhatsApp e a chave Pix separadamente. */
export function WhatsappSummaryButton({ summaryInput, compact = false }: WhatsappSummaryButtonProps) {
  const [copied, setCopied] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showPixPreview, setShowPixPreview] = useState(false);

  const summaryText = buildWhatsappOrderSummary(summaryInput);
  const pixKey = summaryInput.pixKey?.trim() ?? '';
  const hasPixKey = summaryInput.paymentMethod === 'pix' && Boolean(pixKey);
  const missingPixKey = summaryInput.paymentMethod === 'pix' && !pixKey;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(summaryText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    setShowPreview(true);
  };

  const handleCopyPix = async () => {
    if (!pixKey) return;
    const ok = await copyTextToClipboard(pixKey);
    if (ok) {
      setCopiedPix(true);
      window.setTimeout(() => setCopiedPix(false), 2000);
      return;
    }
    setShowPixPreview(true);
  };

  if (compact) {
    return (
      <div className={hasPixKey ? 'grid w-full grid-cols-1 gap-2 sm:grid-cols-2' : 'grid w-full grid-cols-1 gap-2'}>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-center text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#FAF9F6]"
        >
          {copied ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" /> : <MessageCircle className="h-3.5 w-3.5 shrink-0 text-emerald-700" />}
          <span>{copied ? 'Resumo copiado!' : 'Copiar resumo do pedido'}</span>
        </button>
        {hasPixKey && (
          <button
            type="button"
            onClick={() => void handleCopyPix()}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-white px-3 text-center text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#FAF9F6]"
          >
            {copiedPix ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 shrink-0 text-[#5C534E]" />}
            <span>{copiedPix ? 'Chave PIX copiada!' : 'Copiar chave PIX'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3">
      <div className={hasPixKey ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : 'grid grid-cols-1 gap-2'}>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E1916] px-3 text-center text-xs font-semibold text-white transition-colors hover:bg-[#44403C]"
        >
          {copied ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Copy className="h-3.5 w-3.5 shrink-0" />}
          <span>{copied ? 'Resumo copiado!' : 'Copiar resumo do pedido'}</span>
        </button>
        {hasPixKey && (
          <button
            type="button"
            onClick={() => void handleCopyPix()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-3 text-center text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#F5F5F4]"
          >
            {copiedPix ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 shrink-0 text-[#5C534E]" />}
            <span>{copiedPix ? 'Chave PIX copiada!' : 'Copiar chave PIX'}</span>
          </button>
        )}
      </div>

      {missingPixKey && (
        <p className="mt-2 text-[11px] text-[#5C534E]">
          Configure a chave Pix em <strong>Configurações</strong> para habilitar o botão Copiar chave PIX.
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

      {showPixPreview && hasPixKey && (
        <input
          type="text"
          readOnly
          value={pixKey}
          aria-label="Chave PIX"
          onFocus={(e) => e.currentTarget.select()}
          className="mt-2 w-full rounded-lg border border-[#E6E2DC] bg-white p-2 text-xs text-[#44403C] focus:outline-none"
        />
      )}
    </div>
  );
}
