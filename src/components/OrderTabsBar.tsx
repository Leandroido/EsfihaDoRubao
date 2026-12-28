import { RotateCcw, Plus, Trash2 } from 'lucide-react';
import type { OrderDraftTab } from '@/src/types/order';
import { getOrderTabTitle } from '@/src/utils/orderTabsHelpers';

interface OrderTabsBarProps {
  tabs: OrderDraftTab[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onRequestCloseTab: (tab: OrderDraftTab) => void;
  onRequestNewTab: () => void;
  onCancelEditTab?: () => void;
}

/** Barra horizontal de abas dos pedidos em preenchimento com botão para abrir novo pedido. */
export function OrderTabsBar({
  tabs,
  activeTabId,
  onSelectTab,
  onRequestCloseTab,
  onRequestNewTab,
  onCancelEditTab,
}: OrderTabsBarProps) {
  return (
    <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1">
      <div role="tablist" aria-label="Pedidos abertos" className="flex min-w-0 items-center gap-1.5">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const title = getOrderTabTitle(tab);
          const isEditing = Boolean(tab.editingOrder);
          const closeLabel = isEditing ? `Cancelar edição de ${title}` : `Excluir aba ${title}`;

          const handleActionClick = (e: React.MouseEvent) => {
            e.stopPropagation();
            if (isEditing && isActive && onCancelEditTab) {
              onCancelEditTab();
              return;
            }
            onRequestCloseTab(tab);
          };

          return (
            <div
              key={tab.id}
              className={`flex shrink-0 items-center overflow-hidden rounded-xl border transition-colors ${
                isActive
                  ? 'border-[#B73116] bg-[#1E1916] text-white'
                  : 'border-[#E6E2DC] bg-white text-[#44403C] hover:border-[#B73116]/50 hover:bg-[#FAF9F6]'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className="min-h-[40px] max-w-[180px] truncate px-3 text-xs font-semibold focus:outline-none"
              >
                {title}
              </button>
              <button
                type="button"
                onClick={handleActionClick}
                aria-label={closeLabel}
                title={closeLabel}
                className={`flex h-10 w-8 shrink-0 items-center justify-center transition-colors focus:outline-none ${
                  isActive
                    ? 'text-white/75 hover:bg-white/10 hover:text-white'
                    : 'text-[#78716C] hover:bg-[#FDF2EE] hover:text-[#B73116]'
                }`}
              >
                {isEditing ? <RotateCcw className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onRequestNewTab}
        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-[#B73116]/60 bg-[#FDF2EE] px-3 text-xs font-semibold text-[#B73116] transition-colors hover:border-[#B73116] hover:bg-[#FCE8E2]"
      >
        <Plus className="h-3.5 w-3.5" />
        Novo pedido
      </button>
    </div>
  );
}
