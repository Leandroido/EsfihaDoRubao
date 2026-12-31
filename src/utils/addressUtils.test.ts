import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsDirectionUrl,
  buildRouteShareText,
  formatCep,
  formatFullMapsAddress,
  normalizeCep,
} from './addressUtils';

describe('addressUtils', () => {
  it('limpa e formata CEP no padrão 00000-000', () => {
    expect(normalizeCep('11660-000')).toBe('11660000');
    expect(normalizeCep('11660-000999')).toBe('11660000');
    expect(formatCep('11660')).toBe('11660');
    expect(formatCep('11660123')).toBe('11660-123');
    expect(formatCep('11a66b0-1c23')).toBe('11660-123');
  });

  it('padroniza endereço completo com fallback de cidade/UF e sem espaços duplicados', () => {
    expect(formatFullMapsAddress({
      street: '  Av.   Arthur   Costa  Filho ',
      number: ' 100 ',
      neighborhood: ' Centro ',
      complement: 'Apto 2',
    })).toBe('Av. Arthur Costa Filho, 100 - Centro, Caraguatatuba - SP');

    const url = buildGoogleMapsDirectionUrl({
      street: 'Av. Arthur Costa Filho',
      number: '100',
      neighborhood: 'Centro',
      complement: 'Apto 2',
    });
    expect(url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Av. Arthur Costa Filho, 100 - Centro, Caraguatatuba - SP')}`,
    );
  });

  it('usa cidade e UF informadas no endereço do pedido', () => {
    const url = buildGoogleMapsDirectionUrl({
      street: 'Rua das Flores',
      number: '55',
      neighborhood: 'Indaiá',
      complement: '',
      city: 'São Sebastião',
      state: 'SP',
    });
    const decoded = decodeURIComponent(url.split('query=')[1] ?? '');
    expect(decoded).toBe('Rua das Flores, 55 - Indaiá, São Sebastião - SP');
  });

  it('exibe endereço completo logo acima do link e formata pagamento/cobrança por canal e método', () => {
    const address = {
      street: 'Rua das Flores',
      number: '55',
      neighborhood: 'Indaiá',
      complement: 'Casa 2',
      city: 'Caraguatatuba',
      state: 'SP',
    };

    const cashText = buildRouteShareText(address, {
      customerName: 'Maria',
      channel: 'loja',
      paymentMethod: 'dinheiro',
      totalCents: 4500,
      changeForCents: 5000,
      changeDueCents: 500,
      notes: 'Portão azul',
    });
    expect(cashText).toContain('Nome: Maria\nPagamento: Dinheiro — Cobrar R$\u00a045,00 (Troco p/ R$\u00a050,00 -> levar R$\u00a05,00)\nObs: Portão azul');
    expect(cashText).toContain('\n\nEndereço: Rua das Flores, 55 - Indaiá, Caraguatatuba - SP (Casa 2)\nGoogle Maps:\nhttps://www.google.com/maps/search/?api=1&query=');
    expect(cashText).not.toMatch(/waze/i);

    const creditText = buildRouteShareText(address, { paymentMethod: 'a_prazo', totalCents: 4500 });
    expect(creditText).toContain('Pagamento: A prazo — R$\u00a045,00 (Não cobrar na entrega)');

    const pixText = buildRouteShareText(address, { paymentMethod: 'pix', totalCents: 4500 });
    expect(pixText).toContain('Pagamento: Pix — Cobrar R$\u00a045,00');

    const debitText = buildRouteShareText(address, { paymentMethod: 'cartao_debito', totalCents: 3000 });
    expect(debitText).toContain('Pagamento: Cartão de Débito — Cobrar R$\u00a030,00');

    const ifoodText = buildRouteShareText(address, { channel: 'ifood', paymentMethod: 'ifood', totalCents: 5100 });
    expect(ifoodText).toContain('Pagamento: iFood — Pago pelo app (Não cobrar na entrega)');
    expect(ifoodText).not.toContain('51,00');

    const app99Text = buildRouteShareText(address, { channel: '99', paymentMethod: '99', totalCents: 4200 });
    expect(app99Text).toContain('Pagamento: 99 — Pago pelo app (Não cobrar na entrega)');
    expect(app99Text).not.toContain('42,00');

    const ifoodCashText = buildRouteShareText(address, {
      channel: 'ifood',
      paymentMethod: 'dinheiro',
      totalCents: 3000,
      appCustomerPaidCents: 4500,
      changeForCents: 5000,
      changeDueCents: 500,
    });
    expect(ifoodCashText).toContain('Pagamento: iFood — Cobrar em DINHEIRO: R$\u00a045,00 (Troco p/ R$\u00a050,00 -> levar R$\u00a05,00)');
    expect(ifoodCashText).not.toContain('30,00');

    const app99CashNoChange = buildRouteShareText(address, {
      channel: '99',
      paymentMethod: 'dinheiro',
      totalCents: 2200,
      appCustomerPaidCents: 3500,
    });
    expect(app99CashNoChange).toContain('Pagamento: 99 — Cobrar em DINHEIRO: R$\u00a035,00');

    const duplicateNoteText = buildRouteShareText(address, 'casa 2');
    expect(duplicateNoteText).not.toContain('Obs:');
  });
});
