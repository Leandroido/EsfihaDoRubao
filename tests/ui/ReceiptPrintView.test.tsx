import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReceiptPrintView } from '@/src/components/ReceiptPrintView';
import type { Order } from '@/src/types/order';

const ORDER: Order = {
  id: 'o1',
  orderNumber: '1945-10',
  operationDate: '2026-12-21',
  status: 'em_preparo',
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: 'sem cebola' }],
  customerName: 'Maria Silva',
  customerPhone: '11999998888',
  address: {
    street: 'Rua Central',
    number: '42',
    neighborhood: 'Centro',
    complement: 'Casa B',
    cep: '11660-000',
    city: 'Caraguatatuba',
    state: 'SP',
  },
  subtotalCents: 1950,
  deliveryFeeCents: 700,
  totalCents: 2650,
  paymentMethod: 'dinheiro',
  changeForCents: 5000,
  changeDueCents: 2350,
  notes: 'Interfone 2',
  ownerId: 'u1',
  createdAt: '2026-12-21T22:45:10.000Z',
  updatedAt: '2026-12-21T22:45:10.000Z',
};

describe('ReceiptPrintView', () => {
  it('exibe dados completos da comanda térmica incluindo QR Code do Google Maps', () => {
    render(<ReceiptPrintView order={ORDER} width="80mm" preview />);
    expect(screen.getByText('ESFIHA DO RUBÃO')).toBeInTheDocument();
    expect(screen.getByText(/#1945-10/)).toBeInTheDocument();
    expect(screen.getByText(/3x Esfiha Carne/)).toBeInTheDocument();
    expect(screen.getByText(/sem cebola/)).toBeInTheDocument();
    expect(screen.getByText(/Rua Central, 42 - Centro - Casa B/)).toBeInTheDocument();
    expect(screen.getByText(/Ref\.: Casa B/)).toBeInTheDocument();
    expect(screen.getByText(/Caraguatatuba - SP/)).toBeInTheDocument();
    expect(screen.getByText(/Levar troco:/)).toBeInTheDocument();
    expect(screen.getByText(/23,50/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR Code para abrir rota no Google Maps/i })).toBeInTheDocument();
    expect(screen.getByText('Escaneie para abrir rota no Maps')).toBeInTheDocument();
  });

  it('oculta o QR Code quando não há endereço preenchido', () => {
    render(
      <ReceiptPrintView
        order={{ ...ORDER, address: { street: '', number: '', neighborhood: '', complement: '' } }}
        width="58mm"
        preview
      />,
    );
    expect(screen.queryByRole('img', { name: /QR Code/i })).not.toBeInTheDocument();
  });

  it('exibe RETIRADA NO BALCÃO e oculta taxa de entrega e QR Code em pedidos de retirada', () => {
    render(
      <ReceiptPrintView
        order={{ ...ORDER, fulfillmentType: 'retirada', deliveryFeeCents: 0, totalCents: 1950 }}
        width="58mm"
        preview
      />,
    );
    expect(screen.getByText('RETIRADA NO BALCÃO')).toBeInTheDocument();
    expect(screen.queryByText('ENTREGA')).not.toBeInTheDocument();
    expect(screen.queryByText('Taxa de entrega')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /QR Code/i })).not.toBeInTheDocument();
    const article = screen.getByRole('article', { name: /Comanda térmica do pedido/i });
    expect(article).toHaveClass('receipt-paper-58');
    expect(article.style.getPropertyValue('--receipt-width')).toBe('44mm');
    expect(article.style.getPropertyValue('--receipt-left-margin')).toBe('2mm');
    expect(article.style.getPropertyValue('--receipt-font-size')).toBe('10px');
  });
});
