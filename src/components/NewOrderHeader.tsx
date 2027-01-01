import { Printer } from 'lucide-react';
import type { OrderDraftTab } from '@/src/types/order';
import { OrderTabsBar } from './OrderTabsBar';

interface NewOrderHeaderProps {
  editingOrder?: OrderDraftTab['editingOrder'];
  shiftClosed?: boolean;
  successMsg: string | null;
  tabs: OrderDraftTab[];
  activeTabId: string | null;
  onSelectTab: (tabId: string) => void;
  onRequestCloseTab: (tab: OrderDraftTab) => void;
  onRequestNewTab: () => void;
  onCancelEditTab?: () => void;
  onTestPrint?: () => void;
}

/** Cabeçalho da tela de novo pedido com título, banner de turno fechado, teste de impressão e barra de abas. */
export function NewOrderHeader({
  editingOrder,
  shiftClosed = false,
  successMsg,
  tabs,
  activeTabId,
  onSelectTab,
  onRequestCloseTab,
  onRequestNewTab,
  onCancelEditTab,
  onTestPrint,
}: NewOrderHeaderProps) {
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight text-[#1E1916] sm:text-2xl">
          {editingOrder ? `Editando Pedido #${editingOrder.orderNumber}` : 'Novo Pedido'}
        </h1>
        {onTestPrint && (
          <button
            type="button"
            onClick={onTestPrint}
            title="Abrir prévia para testar a impressora térmica"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C534E] shadow-xs transition-colors hover:border-[#B73116]/40 hover:bg-[#FFF5F2] hover:text-[#B73116] focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Testar impressão</span>
          </button>
        )}
      </div>
      {shiftClosed && (
        <div role="alert" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          Serviço fechado. Aguarde o administrador abrir o turno do dia.
        </div>
      )}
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
          onCancelEditTab={onCancelEditTab}
        />
      )}
    </>
  );
}
