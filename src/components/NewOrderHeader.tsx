import type { OrderDraftTab } from '@/src/types/order';
import { OrderTabsBar } from './OrderTabsBar';

interface NewOrderHeaderProps {
  editingOrder?: OrderDraftTab['editingOrder'];
  successMsg: string | null;
  tabs: OrderDraftTab[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onRequestCloseTab: (tab: OrderDraftTab) => void;
  onRequestNewTab: () => void;
}

/** Cabeçalho da tela de novo pedido com título, avisos de status/edição e barra de abas abertas. */
export function NewOrderHeader({
  editingOrder,
  successMsg,
  tabs,
  activeTabId,
  onSelectTab,
  onRequestCloseTab,
  onRequestNewTab,
}: NewOrderHeaderProps) {
  return (
    <>
      <div className="mb-3">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">
          {editingOrder ? `Editando Pedido #${editingOrder.orderNumber}` : 'Novo Pedido'}
        </h1>
      </div>
      {successMsg && (
        <div role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          {successMsg}
        </div>
      )}
      {editingOrder && (
        <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900">
          Editando pedido #{editingOrder.orderNumber} — ao salvar, o pedido será atualizado sem duplicar e pronto para reimpressão.
        </div>
      )}
      {tabs.length > 0 && (
        <OrderTabsBar
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={onSelectTab}
          onRequestCloseTab={onRequestCloseTab}
          onRequestNewTab={onRequestNewTab}
        />
      )}
    </>
  );
}
