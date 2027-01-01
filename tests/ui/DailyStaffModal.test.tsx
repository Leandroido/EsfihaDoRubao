import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DailyStaffModal } from '@/src/components/DailyStaffModal';
import type { DailyProfitSummary, DailyStaffEntry, StaffMember } from '@/src/types/staff';

const STAFF_MEMBERS: StaffMember[] = [
  {
    id: 'st-1',
    name: 'Carlos',
    role: 'motoboy',
    defaultDailyRateCents: 8000,
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'st-2',
    name: 'Maria',
    role: 'esfiheiro',
    defaultDailyRateCents: 12000,
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'st-3',
    name: 'Inativo',
    role: 'ajudante',
    defaultDailyRateCents: 5000,
    active: false,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
];

const EXISTING_ENTRIES: DailyStaffEntry[] = [
  {
    id: 'ds-1',
    operationDate: '2026-12-21',
    staffMemberId: 'st-1',
    staffName: 'Carlos',
    staffRole: 'motoboy',
    dailyRateCents: 8000,
    notes: 'Noite',
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
];

const SUMMARY: DailyProfitSummary = {
  grossProfitCents: 25000,
  totalStaffCostCents: 8000,
  netProfitCents: 17000,
  hasCostData: true,
  totalItemsQty: 10,
  itemsWithCostQty: 10,
};

describe('DailyStaffModal', () => {
  it('escala membro da equipe com diária padrão, alerta duplicidade, edita, remove e copia do dia anterior', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn(async () => null);
    const onEdit = vi.fn(async () => null);
    const onRemove = vi.fn();
    const onCopyPrevious = vi.fn(async () => ({ copiedCount: 1, sourceDate: '2026-12-20' }));

    render(
      <DailyStaffModal
        open
        dateIso="2026-12-21"
        staffMembers={STAFF_MEMBERS}
        entries={EXISTING_ENTRIES}
        loading={false}
        error={null}
        profitSummary={SUMMARY}
        onAdd={onAdd}
        onEdit={onEdit}
        onRemove={onRemove}
        onCopyPrevious={onCopyPrevious}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('dialog', { name: /Equipe do dia 21\/12\/2026/i })).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*250,00/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*170,00/)).toBeInTheDocument();

    const select = screen.getByLabelText('Selecionar membro da equipe');
    expect(screen.queryByRole('option', { name: /Inativo/i })).not.toBeInTheDocument();

    await user.selectOptions(select, 'st-1');
    expect(screen.getByText(/já existe um lançamento de Carlos neste dia/i)).toBeInTheDocument();

    await user.selectOptions(select, 'st-2');
    expect(screen.getByLabelText('Valor da diária')).toHaveValue('120,00');
    await user.type(screen.getByLabelText('Observação da escala'), 'Forno');
    await user.click(screen.getByRole('button', { name: 'Escalar' }));

    await waitFor(() => {
      expect(onAdd).toHaveBeenCalledWith({
        operationDate: '2026-12-21',
        staffMemberId: 'st-2',
        staffName: 'Maria',
        staffRole: 'esfiheiro',
        dailyRateCents: 12000,
        notes: 'Forno',
      });
    });

    await user.click(screen.getByRole('button', { name: 'Copiar do último dia' }));
    expect(await screen.findByText(/1 membro\(s\) copiado\(s\) de 20\/12\/2026/i)).toBeInTheDocument();

    await user.click(screen.getByTitle('Clique para editar a diária'));
    const rateInput = screen.getByLabelText('Nova diária para Carlos');
    await user.clear(rateInput);
    await user.type(rateInput, '95,00');
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onEdit).toHaveBeenCalledWith('ds-1', {
      staffName: 'Carlos',
      staffRole: 'motoboy',
      dailyRateCents: 9500,
      notes: 'Noite',
    });

    await user.click(screen.getByRole('button', { name: 'Remover Carlos da escala' }));
    expect(onRemove).toHaveBeenCalledWith('ds-1');
  });

  it('exibe orientação quando não há membros ativos nem lançamentos no dia', () => {
    render(
      <DailyStaffModal
        open
        dateIso="2026-12-21"
        staffMembers={[]}
        entries={[]}
        loading={false}
        error={null}
        profitSummary={{ ...SUMMARY, hasCostData: false, totalStaffCostCents: 0 }}
        onAdd={vi.fn(async () => null)}
        onEdit={vi.fn(async () => null)}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/Cadastros > Equipe/i)).toBeInTheDocument();
    expect(screen.getByText('Nenhum membro escalado neste dia.')).toBeInTheDocument();
    expect(screen.getByText(/Cadastre os custos dos ingredientes/i)).toBeInTheDocument();
  });

  it('permite inativar membro com ajuste proporcional de diária/observação e reativar em um clique', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn(async () => null);
    const onToggleActive = vi.fn(async () => null);

    const { rerender } = render(
      <DailyStaffModal
        open
        dateIso="2026-12-21"
        staffMembers={STAFF_MEMBERS}
        entries={EXISTING_ENTRIES}
        loading={false}
        error={null}
        profitSummary={SUMMARY}
        onAdd={vi.fn(async () => null)}
        onEdit={onEdit}
        onToggleActive={onToggleActive}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Ativo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inativar Carlos no turno' }));
    expect(onToggleActive).toHaveBeenCalledWith('ds-1', false);

    const rateInput = screen.getByLabelText('Nova diária para Carlos');
    const notesInput = screen.getByLabelText('Observação para Carlos');
    await user.clear(rateInput);
    await user.type(rateInput, '40,00');
    await user.clear(notesInput);
    await user.type(notesInput, 'Saiu mais cedo');
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onEdit).toHaveBeenCalledWith('ds-1', {
      staffName: 'Carlos',
      staffRole: 'motoboy',
      dailyRateCents: 4000,
      notes: 'Saiu mais cedo',
    });

    rerender(
      <DailyStaffModal
        open
        dateIso="2026-12-21"
        staffMembers={STAFF_MEMBERS}
        entries={[{ ...EXISTING_ENTRIES[0], active: false, dailyRateCents: 4000, notes: 'Saiu mais cedo' }]}
        loading={false}
        error={null}
        profitSummary={{ ...SUMMARY, totalStaffCostCents: 4000, netProfitCents: 21000 }}
        onAdd={vi.fn(async () => null)}
        onEdit={onEdit}
        onToggleActive={onToggleActive}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByText(/0 ativo\(s\) de 1/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reativar Carlos no turno' }));
    expect(onToggleActive).toHaveBeenCalledWith('ds-1', true);
  });
});
