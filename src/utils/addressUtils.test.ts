import { describe, expect, it } from 'vitest';
import { buildGoogleMapsDirectionUrl, buildRouteShareText, buildWazeDirectionUrl, formatCep, normalizeCep } from './addressUtils';

describe('addressUtils', () => {
  it('limpa e formata CEP no padrão 00000-000', () => {
    expect(normalizeCep('11660-000')).toBe('11660000');
    expect(normalizeCep('11660-000999')).toBe('11660000');
    expect(formatCep('11660')).toBe('11660');
    expect(formatCep('11660123')).toBe('11660-123');
    expect(formatCep('11a66b0-1c23')).toBe('11660-123');
  });

  it('gera URL gratuita do Google Maps usando cidade padrão quando ausente', () => {
    const url = buildGoogleMapsDirectionUrl({
      street: 'Av. Arthur Costa Filho',
      number: '100',
      neighborhood: 'Centro',
      complement: 'Apto 2',
    });
    expect(url).toContain('https://www.google.com/maps/search/?api=1&query=');
    const decoded = decodeURIComponent(url.split('query=')[1] ?? '');
    expect(decoded).toBe('Av. Arthur Costa Filho, 100, Centro, Caraguatatuba - SP, Brasil');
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
    expect(decoded).toBe('Rua das Flores, 55, Indaiá, São Sebastião - SP, Brasil');
  });

  it('gera URL do Waze e texto compartilhável com links para Maps e Waze', () => {
    const address = {
      street: 'Rua das Flores',
      number: '55',
      neighborhood: 'Indaiá',
      complement: 'Casa 2',
      city: 'Caraguatatuba',
      state: 'SP',
    };
    const wazeUrl = buildWazeDirectionUrl(address);
    expect(wazeUrl).toContain('https://waze.com/ul?q=');
    expect(wazeUrl).toContain('&navigate=yes');

    const shareText = buildRouteShareText(address, {
      customerName: 'Maria',
      paymentMethod: 'cartao_debito',
      notes: 'Portão azul',
    });
    expect(shareText).toContain('Nome: Maria\nPagamento: Cartão de Débito\nEndereço: Rua das Flores, 55 - Indaiá - Casa 2\nObs: Portão azul');
    expect(shareText).toContain('\n\nGoogle Maps:\nhttps://www.google.com/maps/search/?api=1&query=');
    expect(shareText).toContain(`\n\nWaze:\n${wazeUrl}`);

    const duplicateNoteText = buildRouteShareText(address, 'casa 2');
    expect(duplicateNoteText).not.toContain('Obs:');
  });
});
