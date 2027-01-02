import { useState } from 'react';
import { LogOut, Menu } from 'lucide-react';
import { MobileNavDrawer } from './MobileNavDrawer';
import { PWAInstallButton } from './PWAInstallButton';

/** Abas principais de navegação do aplicativo. */
export type AppTab = 'novo' | 'fila' | 'relatorios' | 'catalogo' | 'configuracoes';

interface AppHeaderProps {
  activeTab: AppTab;
  isAdmin: boolean;
  onChangeTab: (tab: AppTab) => void;
  onLogout: () => void;
}

/**
 * Cabeçalho superior com a identidade visual da logo Esfiha do Rubão.
 * Desktop em 3 zonas limpas; celular com menu no topo esquerdo e barra inferior.
 */
export function AppHeader({ activeTab, onChangeTab, onLogout }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b-2 border-[#FFDE00] bg-[#B73116] text-white">
        <div className="flex h-14 w-full items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:h-16">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('novo')}
              className="flex min-w-0 items-center gap-2 whitespace-nowrap text-sm font-bold tracking-tight text-white sm:gap-2.5 sm:text-lg"
            >
              <img
                src="/assets/aistudio/Logo_Esfiha_do_Rub_o_4981c361.jpg"
                alt="Esfiha do Rubão"
                className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-white/25 sm:h-9 sm:w-9"
              />
              <span className="truncate">Esfiha do Rubão</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sair da conta"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/15 sm:px-3"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <MobileNavDrawer
        open={menuOpen}
        activeTab={activeTab}
        onSelectTab={onChangeTab}
        onLogout={onLogout}
        onClose={() => setMenuOpen(false)}
      />
    </>
  );
}
