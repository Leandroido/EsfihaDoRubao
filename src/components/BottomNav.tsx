import { BarChart3, ClipboardList, LayoutGrid, PlusCircle, Settings } from 'lucide-react';
import type { AppTab } from './AppHeader';

interface BottomNavProps {
  activeTab: AppTab;
  isAdmin: boolean;
  onChangeTab: (tab: AppTab) => void;
}

/** Barra de navegação inferior fixa exclusiva para celular (zona do polegar). */
export function BottomNav({ activeTab, onChangeTab }: BottomNavProps) {
  const items: Array<{ id: AppTab; label: string; Icon: typeof PlusCircle }> = [
    { id: 'novo', label: 'Pedido', Icon: PlusCircle },
    { id: 'fila', label: 'Fila', Icon: ClipboardList },
    { id: 'relatorios', label: 'Relatórios', Icon: BarChart3 },
    { id: 'catalogo', label: 'Cadastros', Icon: LayoutGrid },
    { id: 'configuracoes', label: 'Config.', Icon: Settings },
  ];

  return (
    <nav
      aria-label="Navegação móvel"
      className="no-print fixed right-0 bottom-0 left-0 z-30 border-t border-[#E6E2DC] bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="grid h-16 grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]">
        {items.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#B73116]' : 'text-[#5C534E]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
