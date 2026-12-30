import { describe, expect, it } from 'vitest';
import { buildWhatsappOrderSummary, detectPixKeyType } from './whatsappSummary';

describe('whatsappSummary', () => {
  it('inclui agradecimento, conferência, resumo sem asteriscos e aviso com tipo da chave Pix', () => {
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
      pixKey: '12.345.678/0001-95',
      pixMerchantName: 'Esfiha do Rubao',
    });

    expect(text).toContain('Obrigado pelo seu pedido na Esfiha do Rubão!');
    expect(text).toContain('Por favor, confira os dados do seu pedido abaixo:');
    expect(text).toContain('Resumo do pedido #2010-05');
    expect(text).not.toContain('*');
    expect(text).not.toMatch(/waze/i);
    expect(text).toContain('Cliente: Pedro');
    expect(text).toContain('Entrega: Av. Brasil, 100 - Vila Nova - Casa 2');
    expect(text).toContain('Entrega: Av. Brasil, 100 - Vila Nova - Casa 2\n\nItens do pedido:\n- 2x Esfiha Queijo');
    expect(text).toMatch(/- 2x Esfiha Queijo — R\$\s*14,00/);
    expect(text).toContain('Obs: bem assada');
    expect(text).toMatch(/- 1x Esfiha Doce — Brinde \(R\$\s*0,00\)/);
    expect(text).toMatch(/\n\nTaxa de entrega: R\$\s*6,00/);
    expect(text).toMatch(/Desconto: -R\$\s*2,00/);
    expect(text).toContain('Obs. geral: Tocar campainha');
    expect(text).toMatch(/Valor total: R\$\s*18,00/);
    expect(text).toContain('Forma de pagamento: Pix');
    expect(text).not.toContain('12.345.678/0001-95');
    expect(text).toContain('Recebedor: Esfiha do Rubao');
    expect(text.endsWith('Segue chave pix a seguir, CNPJ')).toBe(true);
  });

  it('omite aviso de chave Pix e informa troco quando pagamento é Dinheiro em retirada', () => {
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

    expect(text).toContain('Resumo do pedido');
    expect(text).not.toContain('*');
    expect(text).toContain('Modalidade: Retirada no balcão');
    expect(text).toMatch(/Forma de pagamento: Dinheiro \(troco para R\$\s*50,00 · levar R\$\s*30,50\)/);
    expect(text).not.toContain('Segue chave pix');
  });

  it('omite aviso de chave Pix para cartão mesmo com pixKey configurada', () => {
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

    expect(text).toContain('Forma de pagamento: Cartão de Crédito');
    expect(text).not.toContain('*');
    expect(text).not.toContain('Segue chave pix');
  });

  it('omite todos os valores monetários e dados de Pix no resumo para pedidos 99 e iFood', () => {
    const text = buildWhatsappOrderSummary({
      orderNumber: '2020-01',
      customerName: 'Lucas',
      channel: '99',
      fulfillmentType: 'delivery',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      items: [
        { productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: 'bem assada' },
        { productId: 'p2', productName: 'Esfiha Doce', unitPriceCents: 0, isGift: true, quantity: 1, notes: '' },
      ],
      subtotalCents: 1300,
      deliveryFeeCents: 600,
      discountCents: -200,
      totalCents: 2100,
      paymentMethod: '99',
      changeForCents: 5000,
      changeDueCents: 2900,
      notes: 'Sem guardanapo',
      pixKey: '12345678900',
    });

    expect(text).toContain('- 2x Esfiha Carne');
    expect(text).toContain('Obs: bem assada');
    expect(text).toContain('- 1x Esfiha Doce');
    expect(text).toContain('Obs. geral: Sem guardanapo');
    expect(text).toContain('Forma de pagamento: 99');
    expect(text).not.toContain('R$');
    expect(text).not.toContain('Brinde');
    expect(text).not.toContain('Taxa de entrega');
    expect(text).not.toContain('Desconto');
    expect(text).not.toContain('Acréscimo');
    expect(text).not.toContain('Valor total');
    expect(text).not.toContain('troco');
    expect(text).not.toContain('Segue chave pix');
  });

  it('exibe apenas o valor pago pelo cliente no app como Valor total quando informado em pedido 99/iFood', () => {
    const text = buildWhatsappOrderSummary({
      orderNumber: '2020-02',
      customerName: 'Lucas',
      channel: 'ifood',
      fulfillmentType: 'delivery',
      address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
      items: [{ productId: 'p1', productName: 'Esfiha Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
      subtotalCents: 1300,
      deliveryFeeCents: 600,
      discountCents: 300,
      appCustomerPaidCents: 2490,
      totalCents: 1600,
      paymentMethod: 'ifood',
      changeForCents: null,
      changeDueCents: 0,
    });

    expect(text).toContain('Entrega: Rua A, 10 - Centro\n\nItens do pedido:\n- 2x Esfiha Carne');
    expect(text).toMatch(/Valor total: R\$\s*24,90/);
    expect(text).not.toMatch(/2x Esfiha Carne — R\$/);
    expect(text).not.toContain('Taxa de entrega');
    expect(text).not.toContain('Desconto');
  });

  it('detecta corretamente os tipos de chave Pix', () => {
    expect(detectPixKeyType('12.345.678/0001-95')).toBe('CNPJ');
    expect(detectPixKeyType('12345678000195')).toBe('CNPJ');
    expect(detectPixKeyType('123.456.789-00')).toBe('CPF');
    expect(detectPixKeyType('12345678900')).toBe('CPF');
    expect(detectPixKeyType('(12) 99999-8888')).toBe('Telefone');
    expect(detectPixKeyType('+5512999998888')).toBe('Telefone');
    expect(detectPixKeyType('12999998888')).toBe('Telefone');
    expect(detectPixKeyType('contato@esfihadorubao.com.br')).toBe('E-mail');
    expect(detectPixKeyType('123e4567-e89b-12d3-a456-426614174000')).toBe('Chave aleatória');
    expect(detectPixKeyType('   ')).toBeNull();
  });
});
