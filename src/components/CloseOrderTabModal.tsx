import type { OrderDraftTab } from '@/src/types/order';
import { getOrderTabTitle } from '@/src/utils/orderTabsHelpers';

interface CloseOrderTabModalProps {
  tab: OrderDraftTab;
  onCancel: () => void;
  onConfirm: (tabId: string) => void;
}

/** Modal de confirmação ao tentar fechar uma aba de pedido que já possui itens. */
export function CloseOrderTabModal({ tab, onCancel, onConfirm }: CloseOrderTabModalProps) {
  const title = getOrderTabTitle(tab);
  const itemsCount = tab.draft.items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Fechar aba ${title}`}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-bold text-[#1E1916]">Fechar "{title}"?</h2>
        <p className="mt-1.5 text-sm text-[#5C534E]">
          Este pedido possui {itemsCount} {itemsCount === 1 ? 'item adicionado' : 'itens adicionados'}. Fechar a aba descartará o rascunho.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(tab.id)}
            className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]"
          >
            Fechar aba
          </button>
        </div>
      </div>
    </div>
  );
}
