import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectMotoboyModal } from '@/src/components/SelectMotoboyModal';
import type { DailyExpense } from '@/src/types/expense';
import type { Order } from '@/src/types/order';

const ORDER: Order = {
  id: 'o1',
  orderNumber: '2030-01',
  operationDate: '2026-12-27',
  status: 'em_preparo',
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitPriceCents: 650, notes: '' }],
  customerName: 'Ana',
  customerPhone: '',
  address: { street: 'Av. Brasil', number: '10', neighborhood: 'Centro', complement: '' },
  subtotalCents: 1300,
  deliveryFeeCents: 700,
  totalCents: 2000,
  paymentMethod: 'pix',
  changeForCents: null,
  changeDueCents: 0,
  notes: '',
  ownerId: 'u1',
  createdAt: '2026-12-27T20:00:00Z',
  updatedAt: '2026-12-27T20:00:00Z',
};

const MOTOBOYS: DailyExpense[] = [
  { id: 'd1', operationDate: '2026-12-27', expenseTypeId: 'm1', expenseName: 'Motoboy 1', expenseRole: 'motoboy', amountCents: 0, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'd2', operationDate: '2026-12-27', expenseTypeId: 'm2', expenseName: 'Motoboy 2', expenseRole: 'motoboy', amountCents: 1400, notes: '', ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('SelectMotoboyModal', () => {
  it('exibe taxa a somar, acumulado de cada motoboy e confirma seleção', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <SelectMotoboyModal
        order={ORDER}
        options={MOTOBOYS}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText(/7,00/)).toBeInTheDocument();
    expect(screen.getByText(/Acum\.: R\$\s*14,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Motoboy 1/i }));
    expect(onConfirm).toHaveBeenCalledWith(MOTOBOYS[0]);
  });

  it('permite sair sem vincular motoboy e avisa quando taxa já foi aplicada', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <SelectMotoboyModal
        order={{ ...ORDER, motoboyFeeAppliedCents: 700 }}
        options={MOTOBOYS}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText(/já foi aplicada anteriormente/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sair sem vincular motoboy/i }));
    expect(onConfirm).toHaveBeenCalledWith(null);
  });

  it('destaca o motoboy atual no modo de vínculo em preparo', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    render(
      <SelectMotoboyModal
        order={{ ...ORDER, motoboyExpenseTypeId: 'm2', motoboyName: 'Motoboy 2', motoboyFeeAppliedCents: 0 }}
        options={MOTOBOYS}
        mode="assign"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText(/quando o pedido sair para entrega/i)).toBeInTheDocument();
    expect(screen.getByText('Atual')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Remover vínculo/i }));
    expect(onConfirm).toHaveBeenCalledWith(null);
  });
});
