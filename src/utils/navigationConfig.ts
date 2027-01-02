/** Identificadores das subabas disponíveis em Cadastros. */
export type CatalogSubTab = 'produtos' | 'ingredientes' | 'embalagens' | 'unidades' | 'notas' | 'taxas' | 'clientes' | 'equipe';

/** Identificadores das subabas disponíveis em Relatórios. */
export type ReportTab = 'vendas' | 'itens' | 'abc' | 'canais' | 'bairros' | 'picos' | 'crm' | 'equipe' | 'prazo';

/** Item de submenu usado pela sidebar desktop e pela barra compacta móvel. */
export interface NavSubItem<T extends string> {
  id: T;
  label: string;
}

const SIDEBAR_COLLAPSED_KEY = 'esfihadorubao:sidebar-collapsed';

/** Lista os subitens de Cadastros respeitando a visibilidade exclusiva de administrador para Equipe. */
export function buildCatalogSubNav(isAdmin: boolean): NavSubItem<CatalogSubTab>[] {
  return [
    { id: 'produtos', label: 'Produtos' },
    { id: 'ingredientes', label: 'Ingredientes' },
    { id: 'embalagens', label: 'Embalagens' },
    { id: 'unidades', label: 'Unidades' },
    { id: 'notas', label: 'Notas' },
    { id: 'taxas', label: 'Taxas' },
    { id: 'clientes', label: 'Clientes' },
    ...(isAdmin ? [{ id: 'equipe' as const, label: 'Equipe' }] : []),
  ];
}

/** Lista os subitens de Relatórios respeitando a visibilidade exclusiva de administrador para Custo com equipe. */
export function buildReportSubNav(isAdmin: boolean): NavSubItem<ReportTab>[] {
  return [
    { id: 'vendas', label: 'Vendas por período' },
    { id: 'itens', label: 'Itens vendidos' },
    { id: 'abc', label: 'Curva ABC' },
    { id: 'canais', label: 'Canais e pagamentos' },
    { id: 'bairros', label: 'Bairros e entregas' },
    { id: 'picos', label: 'Horários de pico' },
    { id: 'crm', label: 'Clientes (CRM)' },
    ...(isAdmin ? [{ id: 'equipe' as const, label: 'Custo com equipe' }] : []),
    { id: 'prazo', label: 'A prazo' },
  ];
}

/** Lê a preferência de recolhimento da barra lateral desktop no localStorage. */
export function loadSidebarCollapsed(): boolean {
  try { return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'; } catch { return false; }
}

/** Persiste a preferência de recolhimento da barra lateral desktop no localStorage. */
export function saveSidebarCollapsed(collapsed: boolean): void {
  try { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? 'true' : 'false'); } catch { /* Ignora falha de storage. */ }
}
