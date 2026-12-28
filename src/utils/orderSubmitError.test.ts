import { describe, expect, it } from 'vitest';
import { formatCreditLookupError, formatOrderSaveError } from './orderSubmitError';

describe('orderSubmitError', () => {
  it('distingue erro de permissão/status, documento inexistente, dados inválidos e rede ao salvar edição', () => {
    const permJson = new Error(JSON.stringify({ error: 'Missing or insufficient permissions (permission-denied).' }));
    expect(formatOrderSaveError(permJson, true)).toContain('Em preparo');
    expect(formatOrderSaveError(permJson, false)).toContain('Sem permissão');

    expect(formatOrderSaveError(new Error('not-found: no document to update'), true)).toContain('excluído');
    expect(formatOrderSaveError(new TypeError("Cannot read properties of undefined (reading 'trim')"), true)).toContain('Dados inválidos');
    expect(formatOrderSaveError(new Error('unavailable: client is offline'), true)).toContain('Verifique sua conexão');
    expect(formatOrderSaveError(new Error('unexpected failure'), true)).toContain('Não foi possível atualizar o pedido');
  });

  it('distingue erro de permissão vs conexão na checagem de cliente a prazo', () => {
    expect(formatCreditLookupError(new Error('permission-denied'))).toContain('Sem permissão');
    expect(formatCreditLookupError(new Error('client is offline'))).toContain('Verifique sua conexão');
  });
});
