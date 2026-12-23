import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PrintPreviewModal } from '@/src/components/PrintPreviewModal';
import type { Order } from '@/src/types/order';

const ORDER: Order = {
  id: 'o1', orderNumber: '1930-00', operationDate: '2026-12-21', status: 'em_preparo',
  fulfillmentType: 'retirada',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
  customerName: 'Ana', customerPhone: '',
  address: { street: '', number: '', neighborhood: '', complement: '' },
  subtotalCents: 1300, deliveryFeeCents: 0, totalCents: 1300,
  paymentMethod: 'pix', changeForCents: null, changeDueCents: 0, notes: '',
  ownerId: 'u1', createdAt: '2026-12-21T22:30:00.000Z', updatedAt: '2026-12-21T22:30:00.000Z',
};

describe('PrintPreviewModal', () => {
  it('foca o botão Imprimir ao abrir, imprime ao clicar e fecha com Escape', async () => {
    const user = userEvent.setup();
    const onPrint = vi.fn();
    const onClose = vi.fn();

    render(
      <PrintPreviewModal
        order={ORDER}
        open
        width="80mm"
        onChangeWidth={vi.fn()}
        onPrint={onPrint}
        onClose={onClose}
      />,
    );

    const printBtn = screen.getByRole('button', { name: 'Imprimir' });
    expect(printBtn).toHaveFocus();

    await user.click(printBtn);
    expect(onPrint).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
