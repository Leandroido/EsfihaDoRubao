import { useEffect, useState } from 'react';
import { BarChart3, ChevronDown, ClipboardList, LayoutGrid, PanelLeftClose, PanelLeftOpen, PlusCircle, Settings } from 'lucide-react';
import type { AppTab } from './AppHeader';
import { buildCatalogSubNav, buildReportSubNav, type CatalogSubTab, type NavSubItem, type ReportTab } from '@/src/utils/navigationConfig';

interface DesktopSidebarProps {
  activeTab: AppTab;
  catalogSubTab: CatalogSubTab;
  reportSubTab: ReportTab;
  isAdmin: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onChangeTab: (tab: AppTab) => void;
  onSelectCatalogSubTab: (subTab: CatalogSubTab) => void;
  onSelectReportSubTab: (subTab: ReportTab) => void;
}

/** Barra lateral esquerda recolhível (desktop) com submenus expansíveis para Relatórios e Cadastros. */
export function DesktopSidebar({
  activeTab, catalogSubTab, reportSubTab, isAdmin, collapsed,
  onToggleCollapse, onChangeTab, onSelectCatalogSubTab, onSelectReportSubTab,
}: DesktopSidebarProps) {
  const [reportsOpen, setReportsOpen] = useState(activeTab === 'relatorios');
  const [catalogOpen, setCatalogOpen] = useState(activeTab === 'catalogo');

  useEffect(() => {
    if (activeTab === 'relatorios') setReportsOpen(true);
    if (activeTab === 'catalogo') setCatalogOpen(true);
  }, [activeTab]);

  const reportItems = buildReportSubNav(isAdmin);
  const catalogItems = buildCatalogSubNav(isAdmin);

  const mainBtnClass = (active: boolean) =>
    `flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-2.5 text-sm font-semibold transition-colors ${
      collapsed ? 'justify-center' : ''
    } ${active ? 'bg-[#FDF2EE] text-[#B73116]' : 'text-[#44403C] hover:bg-[#F5F3EE] hover:text-[#1E1916]'}`;

  const renderGroup = <T extends string>(
    id: 'relatorios' | 'catalogo',
    label: string,
    Icon: typeof BarChart3,
    open: boolean,
    setOpen: (next: boolean) => void,
    items: NavSubItem<T>[],
    activeSub: T,
    onSelectSub: (sub: T) => void,
  ) => {
    const active = activeTab === id;
    return (
      <div className="space-y-0.5">
        <div className="flex items-center">
          <button
            type="button"
            title={collapsed ? label : undefined}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            onClick={() => { onChangeTab(id); setOpen(true); }}
            className={`${mainBtnClass(active)} flex-1 min-w-0`}
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </button>
          {!collapsed && (
            <button
              type="button"
              aria-label={open ? `Recolher submenu ${label}` : `Expandir submenu ${label}`}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="ml-0.5 flex h-9 w-7 shrink-0 items-center justify-center rounded-lg text-[#78716C] hover:bg-[#F5F3EE] hover:text-[#1E1916]"
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
        {!collapsed && open && (
          <div className="ml-4 space-y-0.5 border-l border-[#E6E2DC] pl-2.5">
            {items.map((sub) => {
              const subActive = active && activeSub === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  aria-current={subActive ? 'page' : undefined}
                  onClick={() => { onChangeTab(id); onSelectSub(sub.id); }}
                  className={`flex min-h-[34px] w-full items-center rounded-lg px-2.5 text-left text-xs font-medium whitespace-nowrap transition-colors ${
                    subActive
                      ? 'bg-[#FDF2EE] font-semibold text-[#B73116]'
                      : 'text-[#5C534E] hover:bg-[#F5F3EE] hover:text-[#1E1916]'
                  }`}
                >
                  <span className="truncate">{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      className={`no-print sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-r border-[#E6E2DC] bg-white transition-all duration-150 md:flex lg:top-16 lg:h-[calc(100vh-4rem)] ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className={`flex items-center border-b border-[#F0EEE8] p-2 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {!collapsed && <span className="px-2 text-[11px] font-bold tracking-wide text-[#78716C] uppercase">Menu</span>}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F3EE] hover:text-[#1E1916]"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto p-2">
        <button type="button" title={collapsed ? 'Novo Pedido' : undefined} aria-label="Novo Pedido" aria-current={activeTab === 'novo' ? 'page' : undefined} onClick={() => onChangeTab('novo')} className={mainBtnClass(activeTab === 'novo')}>
          <PlusCircle className="h-4.5 w-4.5 shrink-0" />
          {!collapsed && <span className="truncate">Novo Pedido</span>}
        </button>
        <button type="button" title={collapsed ? 'Pedidos' : undefined} aria-label="Pedidos" aria-current={activeTab === 'fila' ? 'page' : undefined} onClick={() => onChangeTab('fila')} className={mainBtnClass(activeTab === 'fila')}>
          <ClipboardList className="h-4.5 w-4.5 shrink-0" />
          {!collapsed && <span className="truncate">Pedidos</span>}
        </button>
        {renderGroup('relatorios', 'Relatórios', BarChart3, reportsOpen, setReportsOpen, reportItems, reportSubTab, onSelectReportSubTab)}
        {renderGroup('catalogo', 'Cadastros', LayoutGrid, catalogOpen, setCatalogOpen, catalogItems, catalogSubTab, onSelectCatalogSubTab)}
        <button type="button" title={collapsed ? 'Configurações' : undefined} aria-label="Configurações" aria-current={activeTab === 'configuracoes' ? 'page' : undefined} onClick={() => onChangeTab('configuracoes')} className={mainBtnClass(activeTab === 'configuracoes')}>
          <Settings className="h-4.5 w-4.5 shrink-0" />
          {!collapsed && <span className="truncate">Configurações</span>}
        </button>
      </nav>
    </aside>
  );
}
