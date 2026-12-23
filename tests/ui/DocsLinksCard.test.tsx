import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DocsLinksCard } from '@/src/components/DocsLinksCard';

describe('DocsLinksCard', () => {
  it('abre o Manual do Usuário e o Mapa Técnico no modal e fecha corretamente', async () => {
    const user = userEvent.setup();
    render(<DocsLinksCard />);

    await user.click(screen.getByRole('button', { name: /Manual do Usuário/i }));
    expect(screen.getByRole('dialog', { name: /Manual do Usuário/i })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Fechar' })[0]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mapa Técnico/i }));
    expect(screen.getByRole('dialog', { name: /Mapa Técnico/i })).toBeInTheDocument();
  });
});
