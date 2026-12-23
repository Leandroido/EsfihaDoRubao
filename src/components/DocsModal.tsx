import { X } from 'lucide-react';
import { parseInlineSegments, parseMarkdownBlocks } from '@/src/utils/markdownLines';

interface DocsModalProps {
  open: boolean;
  title: string;
  markdown: string;
  onClose: () => void;
}

function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInlineSegments(text).map((seg, idx) => {
        if (seg.type === 'bold') return <strong key={idx} className="font-semibold text-[#1E1916]">{seg.value}</strong>;
        if (seg.type === 'code') {
          return (
            <code key={idx} className="rounded bg-[#F5F5F4] px-1 py-0.5 font-mono text-[12px] text-[#962610]">
              {seg.value}
            </code>
          );
        }
        return <span key={idx}>{seg.value}</span>;
      })}
    </>
  );
}

/** Modal de leitura segura para exibir o Manual do Usuário e o Mapa Técnico sem sair do app. */
export function DocsModal({ open, title, markdown, onClose }: DocsModalProps) {
  if (!open) return null;
  const blocks = parseMarkdownBlocks(markdown);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-[#E6E2DC] px-5 py-3.5">
          <h2 className="text-base font-bold text-[#1E1916]">{title}</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-[#44403C]">
          {blocks.map((block, idx) => {
            if (block.type === 'h1') {
              return <h3 key={idx} className="text-base font-bold text-[#1E1916]"><InlineText text={block.text} /></h3>;
            }
            if (block.type === 'h2') {
              return <h4 key={idx} className="pt-2 text-sm font-bold text-[#B73116]"><InlineText text={block.text} /></h4>;
            }
            if (block.type === 'h3') {
              return <h5 key={idx} className="pt-1 text-sm font-semibold text-[#1E1916]"><InlineText text={block.text} /></h5>;
            }
            if (block.type === 'bullet') {
              return (
                <p key={idx} className={`relative pl-4 ${block.nested ? 'ml-4' : ''}`}>
                  <span className="absolute left-0 text-[#B73116]" aria-hidden="true">•</span>
                  <InlineText text={block.text} />
                </p>
              );
            }
            return <p key={idx}><InlineText text={block.text} /></p>;
          })}
        </div>

        <div className="border-t border-[#E6E2DC] px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-[#1E1916] text-sm font-semibold text-white hover:bg-[#44403C]"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
