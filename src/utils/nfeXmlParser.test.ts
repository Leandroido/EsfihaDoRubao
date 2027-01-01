// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/src/types/catalog';
import { extractIngredientKeywords, normalizeNfeUnit, parseNfeXml } from './nfeXmlParser';

const INGREDIENTS: Ingredient[] = [
  {
    id: 'i1',
    name: 'Queijo Mussarela',
    unit: 'kg',
    costCents: 4000,
    supplierAliases: ['7891234567890'],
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
    supplierAliases: ['FARINHA ESPECIAL ANACONDA 25KG'],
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

const SAMPLE_NFE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe>
      <ide><dhEmi>2026-12-22T10:15:00-03:00</dhEmi></ide>
      <emit><xNome>Atacadão Alimentos LTDA</xNome></emit>
      <det nItem="1">
        <prod>
          <cProd>101</cProd>
          <cEAN>7891234567890</cEAN>
          <xProd>MUSSARELA PECA LATICINIO SUL</xProd>
          <uCom>KG</uCom>
          <qCom>4.0000</qCom>
          <vProd>168.00</vProd>
        </prod>
      </det>
      <det nItem="2">
        <prod>
          <cProd>102</cProd>
          <cEAN>SEM GTIN</cEAN>
          <xProd>FARINHA ESPECIAL ANACONDA 25KG</xProd>
          <uCom>GR</uCom>
          <qCom>5000</qCom>
          <vProd>35.00</vProd>
        </prod>
      </det>
      <det nItem="3">
        <prod>
          <cProd>103</cProd>
          <cEAN>SEM GTIN</cEAN>
          <xProd>CALABRESA DEFUMADA PCT 5KG CX</xProd>
          <uCom>KG</uCom>
          <qCom>5</qCom>
          <vProd>150.00</vProd>
        </prod>
      </det>
      <det nItem="4">
        <prod>
          <cProd>104</cProd>
          <cEAN>7899999999999</cEAN>
          <xProd>AZEITE EXTRA VIRGEM 500ML</xProd>
          <uCom>ML</uCom>
          <qCom>500</qCom>
          <vProd>42.90</vProd>
        </prod>
      </det>
    </infNFe>
  </NFe>
</nfeProc>`;

describe('nfeXmlParser', () => {
  it('normaliza unidades comerciais e remove palavras-chave de embalagem', () => {
    expect(normalizeNfeUnit('KG')).toBe('kg');
    expect(normalizeNfeUnit('GR')).toBe('g');
    expect(normalizeNfeUnit('L')).toBe('l');
    expect(normalizeNfeUnit('ML')).toBe('ml');
    expect(normalizeNfeUnit('UND')).toBe('un');
    expect(extractIngredientKeywords('CALABRESA DEFUMADA PCT 5KG CX')).toEqual(['calabresa', 'defumada']);
  });

  it('extrai fornecedor, data e realiza vínculo em cascata (alias EAN/descrição, sugestão e sem vínculo)', () => {
    const result = parseNfeXml(SAMPLE_NFE_XML, INGREDIENTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.supplier).toBe('Atacadão Alimentos LTDA');
    expect(result.noteDate).toBe('2026-12-22');
    expect(result.items).toHaveLength(4);

    // 1º: match exato por cEAN salvo em supplierAliases
    expect(result.items[0]).toMatchObject({
      ingredientId: 'i1',
      ingredientName: 'Queijo Mussarela',
      matchStatus: 'auto',
      isNew: false,
      packageQuantity: 4,
      packageUnit: 'kg',
      totalPriceCents: 16800,
      supplierAlias: '7891234567890',
    });

    // 1º: match exato por descrição salva em supplierAliases (ignorando SEM GTIN)
    expect(result.items[1]).toMatchObject({
      ingredientId: 'i2',
      ingredientName: 'Farinha de Trigo',
      matchStatus: 'auto',
      isNew: false,
      packageQuantity: 5000,
      packageUnit: 'g',
      totalPriceCents: 3500,
      supplierAlias: 'FARINHA ESPECIAL ANACONDA 25KG',
    });

    // 2º: sugestão por palavras-chave limpas
    expect(result.items[2]).toMatchObject({
      ingredientId: 'i3',
      ingredientName: 'Calabresa Defumada',
      matchStatus: 'suggested',
      isNew: false,
      packageQuantity: 5,
      packageUnit: 'kg',
      totalPriceCents: 15000,
    });

    // 3º: sem vínculo -> novo ingrediente com alias EAN para memorização futura
    expect(result.items[3]).toMatchObject({
      ingredientId: '',
      ingredientName: 'AZEITE EXTRA VIRGEM 500ML',
      matchStatus: 'unmatched',
      isNew: true,
      packageQuantity: 500,
      packageUnit: 'ml',
      totalPriceCents: 4290,
      supplierAlias: '7899999999999',
    });
  });

  it('retorna erro amigável para XML inválido ou sem itens', () => {
    expect(parseNfeXml('<invalido', INGREDIENTS)).toEqual({
      ok: false,
      error: 'Arquivo XML inválido ou corrompido.',
    });
    expect(parseNfeXml('<nfeProc><NFe><infNFe></infNFe></NFe></nfeProc>', INGREDIENTS)).toEqual({
      ok: false,
      error: 'Nenhum item encontrado no XML da NF-e.',
    });
  });
});
