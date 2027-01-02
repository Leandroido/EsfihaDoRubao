import { useState } from 'react';
import { X } from 'lucide-react';

interface PasteReceiptModalProps {
  onClose: () => void;
  onProcess: (text: string) => string | null;
}

/** Modal para colar o texto copiado do cupom fiscal (SEFAZ-SP/NFC-e/SAT) e carregar itens na nota. */
export function PasteReceiptModal({ onClose, onProcess }: PasteReceiptModalProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleProcess = () => {
    setError(null);
    const err = onProcess(text);
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="paste-receipt-title"
        className="w-full max-w-lg rounded-2xl border border-[#E6E2DC] bg-white p-4 shadow-xl sm:p-5"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="paste-receipt-title" className="text-base font-bold text-[#1E1916]">
              Colar Texto Cupom
            </h3>
            <p className="mt-1 text-xs text-[#5C534E]">
              Leia o QR Code do cupom fiscal com a câmera do celular, copie os itens da página da SEFAZ e cole abaixo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1.5 text-[#5C534E] hover:bg-[#FAF9F6] hover:text-[#1E1916]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label htmlFor="receipt-text-input" className="mt-3 block text-xs font-semibold text-[#5C534E]">
          Texto do cupom fiscal
        </label>
        <textarea
          id="receipt-text-input"
          rows={8}
          value={text}
          onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
          placeholder={'Ex.: QUEIJO MUSSARELA (Código: 12345)\nQtde.: 2 UN: KG Vl. Unit.: 40,00 Vl. Total: 80,00'}
          className="mt-1 w-full resize-y rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:bg-white focus:outline-none"
        />

        {error && (
          <p role="alert" className="mt-2 rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[#E6E2DC] bg-white px-4 text-xs font-semibold text-[#5C534E] hover:bg-[#FAF9F6]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleProcess}
            className="min-h-[40px] rounded-xl bg-[#B73116] px-4 text-xs font-semibold text-white hover:bg-[#962610]"
          >
            Processar Itens
          </button>
        </div>
      </div>
    </div>
  );
}
