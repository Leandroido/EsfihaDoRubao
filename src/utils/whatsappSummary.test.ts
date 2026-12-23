import { describe, expect, it } from 'vitest';
import { buildWhatsappOrderSummary } from './whatsappSummary';

describe('whatsappSummary', () => {
  it('inclui agradecimento, conferência, resumo, forma de pagamento, chave Pix e valor quando pagamento é Pix', () => {
    const text = buildWhatsappOrderSummary({
      orderNumber: '2010-05',
      customerName: 'Pedro',
      fulfillmentType: 'delivery',
      address: { street: 'Av. Brasil', number: '100', neighborhood: 'Vila Nova', complement: 'Casa 2' },
      items: [
        { productId: 'p1', productName: 'Esfiha Queijo', unitPriceCents: 700, quantity: 2, notes: 'bem assada' },
        { productId: 'p2', productName: 'Esfiha Doce', unitPriceCents: 0, isGift: true, quantity: 1, notes: '' },
      ],
      subtotalCents: 1400,
      deliveryFeeCents: 600,
      discountCents: 200,
      totalCents: 1800,
      paymentMethod: 'pix',
      changeForCents: null,
      changeDueCents: 0,
      notes: 'Tocar campainha',
      pixKey: '12345678900',
      pixMerchantName: 'Esfiha do Rubao',
    });

    expect(text).toContain('Obrigado pelo seu pedido na Esfiha do Rubão!');
    expect(text).toContain('Por favor, confira os dados do seu pedido abaixo:');
    expect(text).toContain('*Resumo do pedido #2010-05*');
    expect(text).toContain('Cliente: Pedro');
    expect(text).toContain('Entrega: Av. Brasil, 100 - Vila Nova - Casa 2');
    expect(text).toMatch(/- 2x Esfiha Queijo — R\$\s*14,00/);
    expect(text).toContain('Obs: bem assada');
    expect(text).toMatch(/- 1x Esfiha Doce — Brinde \(R\$\s*0,00\)/);
    expect(text).toMatch(/Taxa de entrega: R\$\s*6,00/);
    expect(text).toMatch(/Desconto: -R\$\s*2,00/);
    expect(text).toContain('Obs. geral: Tocar campainha');
    expect(text).toMatch(/\*Valor total:\* R\$\s*18,00/);
    expect(text).toContain('*Forma de pagamento:* Pix');
    expect(text).toContain('*Chave Pix:* 12345678900');
    expect(text).toContain('*Recebedor:* Esfiha do Rubao');
  });

  it('omite chave Pix e informa troco quando pagamento é Dinheiro em retirada', () => {
    const text = buildWhatsappOrderSummary({
      customerName: 'Ana',
      fulfillmentType: 'retirada',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 3, notes: '' }],
      subtotalCents: 1950,
      deliveryFeeCents: 0,
      totalCents: 1950,
      paymentMethod: 'dinheiro',
      changeForCents: 5000,
      changeDueCents: 3050,
      pixKey: '12345678900',
    });

    expect(text).toContain('*Resumo do pedido*');
    expect(text).toContain('Modalidade: Retirada no balcão');
    expect(text).toMatch(/\*Forma de pagamento:\* Dinheiro \(troco para R\$\s*50,00 · levar R\$\s*30,50\)/);
    expect(text).not.toContain('Chave Pix');
  });

  it('omite chave Pix para cartão mesmo com pixKey configurada', () => {
    const text = buildWhatsappOrderSummary({
      fulfillmentType: 'retirada',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      items: [{ productId: 'p1', productName: 'Esfiha Frango', unitPriceCents: 700, quantity: 1, notes: '' }],
      subtotalCents: 700,
      deliveryFeeCents: 0,
      totalCents: 700,
      paymentMethod: 'cartao_credito',
      changeForCents: null,
      changeDueCents: 0,
      pixKey: 'chave-qualquer',
    });

    expect(text).toContain('*Forma de pagamento:* Cartão de Crédito');
    expect(text).not.toContain('Chave Pix');
  });
});
