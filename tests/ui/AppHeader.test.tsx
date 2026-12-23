import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppHeader } from '@/src/components/AppHeader';

describe('AppHeader', () => {
  it('abre o menu lateral móvel no topo esquerdo, navega e fecha ao selecionar opção', async () => {
    const user = userEvent.setup();
    const onChangeTab = vi.fn();
    const onLogout = vi.fn();

    render(<AppHeader activeTab="novo" isAdmin onChangeTab={onChangeTab} onLogout={onLogout} />);

    const menuButton = screen.getByRole('button', { name: /Abrir menu/i });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: /Menu de navegação/i })).toBeInTheDocument();

    const drawerNav = screen.getByRole('navigation', { name: /Opções do menu/i });
    await user.click(drawerNav.querySelector('button:nth-child(4)')!);

    expect(onChangeTab).toHaveBeenCalledWith('catalogo');
    expect(screen.queryByRole('dialog', { name: /Menu de navegação/i })).not.toBeInTheDocument();
  });
});
