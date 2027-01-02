import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DesktopSidebar } from '@/src/components/DesktopSidebar';

describe('DesktopSidebar', () => {
  it('permite navegar para subitens de Relatórios e Cadastros em 1 clique e recolher menu', async () => {
    const user = userEvent.setup();
    const onChangeTab = vi.fn();
    const onSelectCatalogSubTab = vi.fn();
    const onSelectReportSubTab = vi.fn();
    const onToggleCollapse = vi.fn();

    render(
      <DesktopSidebar
        activeTab="relatorios"
        catalogSubTab="produtos"
        reportSubTab="vendas"
        isAdmin
        collapsed={false}
        onToggleCollapse={onToggleCollapse}
        onChangeTab={onChangeTab}
        onSelectCatalogSubTab={onSelectCatalogSubTab}
        onSelectReportSubTab={onSelectReportSubTab}
      />,
    );

    expect(screen.getByRole('button', { name: 'Curva ABC' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Custo com equipe' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Curva ABC' }));
    expect(onChangeTab).toHaveBeenCalledWith('relatorios');
    expect(onSelectReportSubTab).toHaveBeenCalledWith('abc');

    await user.click(screen.getByRole('button', { name: 'Expandir submenu Cadastros' }));
    await user.click(screen.getByRole('button', { name: 'Taxas' }));
    expect(onChangeTab).toHaveBeenCalledWith('catalogo');
    expect(onSelectCatalogSubTab).toHaveBeenCalledWith('taxas');

    await user.click(screen.getByRole('button', { name: 'Recolher menu lateral' }));
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it('oculta subitens exclusivos de administrador quando isAdmin é false', () => {
    render(
      <DesktopSidebar
        activeTab="relatorios"
        catalogSubTab="produtos"
        reportSubTab="vendas"
        isAdmin={false}
        collapsed={false}
        onToggleCollapse={vi.fn()}
        onChangeTab={vi.fn()}
        onSelectCatalogSubTab={vi.fn()}
        onSelectReportSubTab={vi.fn()}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Custo com equipe' })).not.toBeInTheDocument();
  });
});
