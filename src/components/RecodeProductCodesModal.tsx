import { X } from 'lucide-react';
import type { Product } from '@/src/types/catalog';
import { PRODUCT_CATEGORY_LABELS, PRODUCT_CATEGORY_ORDER } from '@/src/utils/orderFormat';
import { buildCategoryProductCodes, getCategoryCodeRangeLabel } from '@/src/utils/productCode';

interface RecodeProductCodesModalProps {
  open: boolean;
  products: Product[];
  running: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Modal de confirmação para recadastrar códigos de todos os produtos usando centenas por categoria. */
export function RecodeProductCodesModal({ open, products, running, onConfirm, onClose }: RecodeProductCodesModalProps) {
  if (!open) return null;

  const pendingCount = buildCategoryProductCodes(products).length;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="recode-modal-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="recode-modal-title" className="text-base font-bold text-[#1E1916]">Recadastrar códigos por categoria</h2>
          <button type="button" aria-label="Fechar" disabled={running} onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4] disabled:opacity-50">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#5C534E]">
          Os produtos serão renumerados em ordem alfabética dentro da centena de cada categoria:
        </p>

        <ul className="mt-3 space-y-1.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3 text-xs text-[#1E1916]">
          {PRODUCT_CATEGORY_ORDER.map((category) => (
            <li key={category} className="flex items-center justify-between gap-2">
              <span className="font-medium">{PRODUCT_CATEGORY_LABELS[category]}</span>
              <span className="rounded-md bg-[#EAE8E1] px-2 py-0.5 font-mono font-bold tabular-nums">
                {getCategoryCodeRangeLabel(category)}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-3 text-xs font-medium text-[#5C534E]">
          {pendingCount === 0
            ? 'Todos os produtos já estão numerados corretamente por categoria.'
            : `${pendingCount} ${pendingCount === 1 ? 'produto será atualizado' : 'produtos serão atualizados'}.`}
        </p>

        <div className="mt-5 flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
          <button type="button" disabled={running} onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4] disabled:opacity-50">
            Cancelar
          </button>
          <button
            type="button"
            disabled={running || pendingCount === 0}
            onClick={onConfirm}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-50"
          >
            {running ? 'Recadastrando...' : 'Confirmar recadastro'}
          </button>
        </div>
      </div>
    </div>
  );
}
