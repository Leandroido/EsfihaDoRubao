import { useEffect } from 'react';
import { BarChart3, ClipboardList, LayoutGrid, LogOut, PlusCircle, Settings, X } from 'lucide-react';
import type { AppTab } from './AppHeader';

interface MobileNavDrawerProps {
  open: boolean;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onLogout: () => void;
  onClose: () => void;
}

const ITEMS: Array<{ id: AppTab; label: string; Icon: typeof PlusCircle }> = [
  { id: 'novo', label: 'Novo Pedido', Icon: PlusCircle },
  { id: 'fila', label: 'Fila do Dia', Icon: ClipboardList },
  { id: 'relatorios', label: 'Relatórios', Icon: BarChart3 },
  { id: 'catalogo', label: 'Cadastros', Icon: LayoutGrid },
  { id: 'configuracoes', label: 'Configurações', Icon: Settings },
];

/** Menu lateral móvel aberto pelo botão no topo esquerdo do cabeçalho. */
export function MobileNavDrawer({ open, activeTab, onSelectTab, onLogout, onClose }: MobileNavDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
      <button
        type="button"
        aria-label="Fechar menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <aside className="relative flex h-full w-72 max-w-[82vw] flex-col bg-white text-[#1E1916] shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-[#FFDE00] bg-[#B73116] px-4 py-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg"
              alt="Esfiha do Rubão"
              className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-white/25"
            />
            <span className="truncate text-sm font-bold tracking-tight">Esfiha do Rubão</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu lateral"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Opções do menu" className="flex-1 space-y-1 overflow-y-auto p-3">
          {ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectTab(id);
                  onClose();
                }}
                className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#FDF2EE] text-[#B73116]'
                    : 'text-[#44403C] hover:bg-[#FAF9F6] hover:text-[#1E1916]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E6E2DC] p-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-[#5C534E] transition-colors hover:bg-[#FAF9F6] hover:text-[#1E1916]"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
