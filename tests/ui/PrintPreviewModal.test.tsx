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
  it('permite ajustar a margem esquerda, a área útil e o tamanho da fonte da comanda na prévia', async () => {
    const user = userEvent.setup();
    const onChangeLeftMargin = vi.fn();
    const onChangeContentWidth = vi.fn();
    const onChangeFontSize = vi.fn();

    render(
      <PrintPreviewModal
        order={ORDER}
        open
        width="58mm"
        leftMarginMm={2}
        contentWidthMm={44}
        contentWidthBounds={{ min: 38, max: 52 }}
        fontSizePx={10}
        fontSizeBounds={{ min: 8, max: 16 }}
        onChangeWidth={vi.fn()}
        onChangeLeftMargin={onChangeLeftMargin}
        onChangeContentWidth={onChangeContentWidth}
        onChangeFontSize={onChangeFontSize}
        onPrint={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('2mm')).toBeInTheDocument();
    expect(screen.getByText('44mm')).toBeInTheDocument();
    expect(screen.getByText('10px')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Aumentar margem esquerda/i }));
    expect(onChangeLeftMargin).toHaveBeenCalledWith(3);
    await user.click(screen.getByRole('button', { name: /Diminuir margem esquerda/i }));
    expect(onChangeLeftMargin).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole('button', { name: /Diminuir área útil/i }));
    expect(onChangeContentWidth).toHaveBeenCalledWith(43);
    await user.click(screen.getByRole('button', { name: /Aumentar área útil/i }));
    expect(onChangeContentWidth).toHaveBeenCalledWith(45);
    await user.click(screen.getByRole('button', { name: /Aumentar tamanho da fonte/i }));
    expect(onChangeFontSize).toHaveBeenCalledWith(11);
    await user.click(screen.getByRole('button', { name: /Diminuir tamanho da fonte/i }));
    expect(onChangeFontSize).toHaveBeenCalledWith(9);
  });
});
