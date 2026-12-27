import { describe, expect, it } from 'vitest';
import { detectPixKeyType } from './pixKeyUtils';

describe('pixKeyUtils', () => {
  it('detecta CNPJ formatado e apenas dígitos', () => {
    expect(detectPixKeyType('12.345.678/0001-95')).toBe('CNPJ');
    expect(detectPixKeyType('12345678000195')).toBe('CNPJ');
  });

  it('detecta CPF formatado, dígitos válidos e padrão', () => {
    expect(detectPixKeyType('123.456.789-00')).toBe('CPF');
    expect(detectPixKeyType('12345678900')).toBe('CPF');
  });

  it('detecta telefone com DDD, parênteses e código de país', () => {
    expect(detectPixKeyType('(12) 99999-8888')).toBe('Telefone');
    expect(detectPixKeyType('+5512999998888')).toBe('Telefone');
    expect(detectPixKeyType('12999998888')).toBe('Telefone');
    expect(detectPixKeyType('1234567890')).toBe('Telefone');
  });

  it('detecta e-mail e chave aleatória UUID', () => {
    expect(detectPixKeyType('contato@esfihadorubao.com.br')).toBe('E-mail');
    expect(detectPixKeyType('123e4567-e89b-12d3-a456-426614174000')).toBe('Chave aleatória');
  });

  it('retorna null para chaves vazias ou caracteres inválidos', () => {
    expect(detectPixKeyType('')).toBeNull();
    expect(detectPixKeyType('   ')).toBeNull();
    expect(detectPixKeyType('chave invalida!')).toBeNull();
  });
});
