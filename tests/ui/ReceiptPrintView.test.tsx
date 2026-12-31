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
    const orderNumberBanner = screen.getByText(/PEDIDO #1945-10/i);
    expect(orderNumberBanner).toBeInTheDocument();
    expect(orderNumberBanner.parentElement).toHaveClass('bg-black', 'text-white');
    expect(screen.getByText(/3x Esfiha Carne/)).toBeInTheDocument();
    const noteEl = screen.getByText('OBS: sem cebola');
    expect(noteEl).toBeInTheDocument();
    expect(noteEl).toHaveClass('font-bold');
    expect(noteEl).not.toHaveClass('text-[95%]');
    expect(screen.getByText('OUTROS (Total: 3)')).toBeInTheDocument();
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

  it('separa os itens por categoria com uma risca apenas entre categorias distintas', () => {
    const orderWithMultipleCategories: Order = {
      ...ORDER,
      items: [
        { productId: 'b1', productName: 'Guaraná Lata', unitPriceCents: 700, quantity: 1, notes: '' },
        { productId: 's1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' },
        { productId: 'd1', productName: 'Esfiha Chocolate', unitPriceCents: 900, quantity: 1, notes: '' },
        { productId: 's2', productName: 'Esfiha Queijo', unitPriceCents: 650, quantity: 1, notes: '' },
      ],
    };
    const products = [
      { id: 'b1', category: 'bebida' as const },
      { id: 's1', category: 'esfiha_salgada' as const },
      { id: 'd1', category: 'esfiha_doce' as const },
      { id: 's2', category: 'esfiha_salgada' as const },
    ];

    render(<ReceiptPrintView order={orderWithMultipleCategories} products={products} width="80mm" preview />);

    const separators = screen.getAllByRole('separator');
    expect(separators).toHaveLength(2);

    expect(screen.getByText('ESFIHAS SALGADAS (Total: 3)')).toBeInTheDocument();
    expect(screen.getByText('ESFIHAS DOCES (Total: 1)')).toBeInTheDocument();
    expect(screen.getByText('BEBIDAS (Total: 1)')).toBeInTheDocument();

    const renderedText = screen.getByRole('article', { name: /Comanda térmica do pedido/i }).textContent ?? '';
    expect(renderedText.indexOf('Esfiha Carne')).toBeLessThan(renderedText.indexOf('Esfiha Queijo'));
    expect(renderedText.indexOf('Esfiha Queijo')).toBeLessThan(renderedText.indexOf('Esfiha Chocolate'));
    expect(renderedText.indexOf('Esfiha Chocolate')).toBeLessThan(renderedText.indexOf('Guaraná Lata'));
  });

  it('não exibe risca divisória quando todos os itens são da mesma categoria', () => {
    render(
      <ReceiptPrintView
        order={ORDER}
        products={[{ id: 'p1', category: 'esfiha_salgada' }]}
        width="80mm"
        preview
      />,
    );
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
  });

  it('oculta todos os valores monetários na comanda impressa para pedidos 99 e iFood', () => {
    render(
      <ReceiptPrintView
        order={{
          ...ORDER,
          channel: 'ifood',
          paymentMethod: 'ifood',
          discountCents: 500,
          appNetProfitCents: 2150,
          totalCents: 2150,
          items: [
            { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: 'sem cebola' },
            { productId: 'p2', productName: 'Esfiha Doce', unitPriceCents: 0, isGift: true, quantity: 1, notes: '' },
          ],
        }}
        width="80mm"
        preview
      />,
    );
    expect(screen.getByText(/3x Esfiha Carne/)).toBeInTheDocument();
    expect(screen.getByText(/1x Esfiha Doce/)).toBeInTheDocument();
    expect(screen.getByText(/iFood — Pago pelo app \(Não cobrar na entrega\)/)).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
    expect(screen.queryByText('Taxa de entrega')).not.toBeInTheDocument();
    expect(screen.queryByText('Desconto')).not.toBeInTheDocument();
    expect(screen.queryByText('TOTAL')).not.toBeInTheDocument();
    expect(screen.queryByText('BRINDE')).not.toBeInTheDocument();
    expect(screen.queryByText(/Troco para/i)).not.toBeInTheDocument();
  });

  it('exibe apenas o TOTAL com o valor pago pelo cliente na comanda impressa de pedidos 99/iFood quando informado', () => {
    render(
      <ReceiptPrintView
        order={{
          ...ORDER,
          channel: '99',
          paymentMethod: '99',
          discountCents: 1000,
          appNetProfitCents: 2150,
          appCustomerPaidCents: 2890,
          totalCents: 1450,
          items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: '' }],
        }}
        width="80mm"
        preview
      />,
    );
    expect(screen.getByText('TOTAL')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*28,90/)).toBeInTheDocument();
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
    expect(screen.queryByText('Taxa de entrega')).not.toBeInTheDocument();
    expect(screen.queryByText('Desconto')).not.toBeInTheDocument();
  });

  it('exibe Cobrar em DINHEIRO e troco na comanda de pedido app com dinheiro na entrega', () => {
    render(
      <ReceiptPrintView
        order={{
          ...ORDER,
          channel: 'ifood',
          paymentMethod: 'dinheiro',
          appNetProfitCents: 3000,
          appCustomerPaidCents: 4500,
          totalCents: 3000,
          changeForCents: 5000,
          changeDueCents: 500,
        }}
        width="80mm"
        preview
      />,
    );
    expect(screen.getByText(/iFood — Cobrar em/)).toBeInTheDocument();
    expect(screen.getByText(/DINHEIRO/)).toBeInTheDocument();
    expect(screen.getByText(/:\s*R\$\s*45,00/)).toBeInTheDocument();
    expect(screen.getByText(/Troco p\/\s*R\$\s*50,00\s*->\s*levar\s*R\$\s*5,00/)).toBeInTheDocument();
    expect(screen.queryByText(/30,00/)).not.toBeInTheDocument();
  });
});
