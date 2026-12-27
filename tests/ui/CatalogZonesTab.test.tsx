import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogZonesTab } from '@/src/components/CatalogZonesTab';
import type { DeliveryZone } from '@/src/types/catalog';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('CatalogZonesTab', () => {
  it('exibe botão de excluir apenas para admin e exige confirmação antes de remover', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();

    const { rerender } = render(
      <CatalogZonesTab
        zones={ZONES}
        isAdmin={false}
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleActive={vi.fn()}
        onDelete={onDelete}
      />,
    );

    expect(screen.queryByRole('button', { name: /Excluir taxa Centro/i })).not.toBeInTheDocument();

    rerender(
      <CatalogZonesTab
        zones={ZONES}
        isAdmin
        onCreate={vi.fn()}
        onEdit={vi.fn()}
        onToggleActive={vi.fn()}
        onDelete={onDelete}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Excluir taxa Centro/i }));
    expect(screen.getByRole('dialog', { name: /Excluir taxa Centro/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Excluir taxa Centro/i }));
    await user.click(screen.getByRole('button', { name: 'Excluir taxa' }));
    expect(onDelete).toHaveBeenCalledWith('z1');
  });
});
