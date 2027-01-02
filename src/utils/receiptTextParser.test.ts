import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/src/types/catalog';
import { parseReceiptText } from './receiptTextParser';

const INGREDIENTS: Ingredient[] = [
  {
    id: 'i1',
    name: 'Queijo Mussarela',
    unit: 'kg',
    costCents: 4000,
    supplierAliases: ['12345'],
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'i2',
    name: 'Farinha de Trigo',
    unit: 'kg',
    costCents: 600,
    supplierAliases: ['FARINHA DE TRIGO 5KG'],
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'i3',
    name: 'Calabresa Defumada',
    unit: 'kg',
    costCents: 3200,
    active: true,
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
  },
];

describe('receiptTextParser', () => {
  it('interpreta cupom SEFAZ-SP/SAT multilinhas com fornecedor, data, código e total na linha seguinte', () => {
    const text = `
      ATACADAO PAULISTA LTDA
      CNPJ: 12.345.678/0001-99
      Extrato No. 001234 - Emissão: 22/12/2026 14:30:00
      QUEIJO MUSSARELA FATIADO
      (Código: 12345)
      Qtde.: 2,5 UN: KG Vl. Unit.: 40,00 Vl. Total: 100,00
      CALABRESA DEFUMADA PCT 5KG
      (Código: 9988)
      Qtde.: 1 UN: KG Vl. Unit.: 1.234,56 Vl. Total:
      1.234,56
      LEITE INTEGRAL 1L
      (Código: 777)
      Qtde.: 12 UN: L Vl. Unit.: 5,50
      Valor total R$ 1.400,56
    `;

    const result = parseReceiptText(text, INGREDIENTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.supplier).toBe('ATACADAO PAULISTA LTDA');
    expect(result.noteDate).toBe('2026-12-22');
    expect(result.items).toHaveLength(3);

    expect(result.items[0]).toMatchObject({
      ingredientId: 'i1',
      ingredientName: 'Queijo Mussarela',
      matchStatus: 'auto',
      isNew: false,
      packageQuantity: 2.5,
      packageUnit: 'kg',
      totalPriceCents: 10000,
      supplierAlias: '12345',
    });

    expect(result.items[1]).toMatchObject({
      ingredientId: 'i3',
      ingredientName: 'Calabresa Defumada',
      matchStatus: 'suggested',
      isNew: false,
      packageQuantity: 1,
      packageUnit: 'kg',
      totalPriceCents: 123456,
    });

    expect(result.items[2]).toMatchObject({
      ingredientId: '',
      ingredientName: 'LEITE INTEGRAL 1L',
      matchStatus: 'unmatched',
      isNew: true,
      packageQuantity: 12,
      packageUnit: 'l',
      totalPriceCents: 6600,
      supplierAlias: '777',
    });
  });

  it('interpreta linha inline SEFAZ-SP sem cabeçalho de fornecedor e sem data', () => {
    const text = `
      QUEIJO MUSSARELA (Código: 12345) Qtde.: 2 UN: KG Vl. Unit.: 20,00 Vl. Total: 40,00
      SUCO NATURAL (Código: 555) Qtde.: 500 UN: ML Vl. Unit.: 0,02 Vl. Total: 10,00
    `;

    const result = parseReceiptText(text, INGREDIENTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.supplier).toBe('');
    expect(result.noteDate).toBe('');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      ingredientId: 'i1',
      matchStatus: 'auto',
      packageQuantity: 2,
      packageUnit: 'kg',
      totalPriceCents: 4000,
    });
    expect(result.items[1]).toMatchObject({
      ingredientId: '',
      matchStatus: 'unmatched',
      packageQuantity: 500,
      packageUnit: 'ml',
      totalPriceCents: 1000,
    });
  });

  it('não consome o primeiro produto multilinhas como fornecedor quando não há cabeçalho', () => {
    const text = `
      QUEIJO MUSSARELA
      (Código: 12345)
      Qtde.: 3 UN: KG Vl. Unit.: 35,00 Vl. Total: 105,00
    `;

    const result = parseReceiptText(text, INGREDIENTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.supplier).toBe('');
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      ingredientId: 'i1',
      matchStatus: 'auto',
      packageQuantity: 3,
      packageUnit: 'kg',
      totalPriceCents: 10500,
    });
  });

  it('interpreta linhas simples, normaliza unidades e faz match por supplierAliases da descrição', () => {
    const text = `
      Sato Distribuidora
      FARINHA DE TRIGO 5KG 2 UN 40,00
      QUEIJO MUSSARELA 3,500 KG R$ 119,00
      OREGANO SECO 250 GR 18,50
      EMBALAGEM ESFIHA 100 UND R$ 35,90
      Valor total R$ 213,40
    `;

    const result = parseReceiptText(text, INGREDIENTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.supplier).toBe('Sato Distribuidora');
    expect(result.noteDate).toBe('');
    expect(result.items).toHaveLength(4);

    expect(result.items[0]).toMatchObject({
      ingredientId: 'i2',
      ingredientName: 'Farinha de Trigo',
      matchStatus: 'auto',
      packageQuantity: 2,
      packageUnit: 'un',
      totalPriceCents: 4000,
      supplierAlias: 'FARINHA DE TRIGO 5KG',
    });

    expect(result.items[1]).toMatchObject({
      ingredientId: 'i1',
      matchStatus: 'suggested',
      packageQuantity: 3.5,
      packageUnit: 'kg',
      totalPriceCents: 11900,
    });

    expect(result.items[2]).toMatchObject({
      ingredientId: '',
      matchStatus: 'unmatched',
      packageQuantity: 250,
      packageUnit: 'g',
      totalPriceCents: 1850,
    });

    expect(result.items[3]).toMatchObject({
      ingredientId: '',
      matchStatus: 'unmatched',
      packageQuantity: 100,
      packageUnit: 'un',
      totalPriceCents: 3590,
    });
  });

  it('retorna erro amigável para texto vazio ou sem itens reconhecíveis', () => {
    expect(parseReceiptText('   \n  ', INGREDIENTS)).toEqual({
      ok: false,
      error: 'Cole o texto do cupom fiscal para importar.',
    });
    expect(parseReceiptText('Obrigado pela preferência!\nVolte sempre.', INGREDIENTS)).toEqual({
      ok: false,
      error: 'Nenhum item reconhecido no texto colado.',
    });
  });
});
