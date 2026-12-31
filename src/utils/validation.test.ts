import { describe, expect, it } from 'vitest';
import type { OrderInput } from '@/src/types/order';
import {
  sanitizeText,
  validateDeliveryZoneInput,
  validateIngredientInput,
  validateOrderInput,
  validateProductInput,
} from './validation';

const VALID_ORDER: OrderInput = {
  fulfillmentType: 'delivery',
  items: [{ productId: 'p1', productName: 'Carne', unitPriceCents: 650, quantity: 2, notes: '' }],
  customerName: 'Maria',
  customerPhone: '11999990000',
  address: { street: 'Rua A', number: '10', neighborhood: 'Centro', complement: '' },
  deliveryFeeCents: 700,
  paymentMethod: 'dinheiro',
  changeForCents: 2000,
  notes: '',
};

describe('validation utils', () => {
  it('trunca e remove espaços extras', () => {
    expect(sanitizeText('  abcde  ', 3)).toBe('abc');
    expect(sanitizeText(undefined as unknown as string, 10)).toBe('');
  });

  it('valida ingredientes simples e compostos corretamente', () => {
    expect(validateIngredientInput({ name: 'Farinha', unit: 'kg', costCents: 500, active: true })).toBeNull();
    expect(validateIngredientInput({ name: 'Massa', unit: 'un', costCents: 100, isComposite: true, yieldQuantity: 10, components: [], active: true })).not.toBeNull();
    expect(validateIngredientInput({
      name: 'Massa', unit: 'un', costCents: 100, isComposite: true, yieldQuantity: 10, active: true,
      components: [{ ingredientId: 'i1', ingredientName: 'Farinha', unit: 'kg', quantity: 1, unitCostCents: 500, totalCostCents: 500 }],
    })).toBeNull();
  });

  it('valida produtos corretamente', () => {
    expect(validateProductInput({ code: '01', name: 'Carne', category: 'esfiha_salgada', priceCents: 650, active: true })).toBeNull();
    expect(validateProductInput({ code: 'A'.repeat(21), name: 'Carne', category: 'esfiha_salgada', priceCents: 650, active: true })).not.toBeNull();
    expect(validateProductInput({ name: 'A', category: 'esfiha_salgada', priceCents: 650, active: true })).not.toBeNull();
    expect(validateProductInput({ name: 'Carne', category: 'esfiha_salgada', priceCents: 0, active: true })).not.toBeNull();
    expect(validateProductInput({ name: 'Combo', category: 'combo', priceCents: 1500, isComposite: true, components: [], active: true })).not.toBeNull();
    expect(
      validateProductInput({
        name: 'Combo',
        category: 'combo',
        priceCents: 1500,
        isComposite: true,
        components: [{ productId: 'p1', productName: 'Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 }],
        active: true,
      }),
    ).toBeNull();
  });

  it('valida taxas de entrega corretamente', () => {
    expect(validateDeliveryZoneInput({ neighborhood: 'Centro', feeCents: 0, active: true })).toBeNull();
    expect(validateDeliveryZoneInput({ neighborhood: 'C', feeCents: 500, active: true })).not.toBeNull();
    expect(validateDeliveryZoneInput({ neighborhood: 'Centro', feeCents: -1, active: true })).not.toBeNull();
  });

  it('valida pedidos, endereço e troco para dinheiro', () => {
    expect(validateOrderInput(VALID_ORDER)).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, items: [] })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, address: { ...VALID_ORDER.address, street: '' } })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, changeForCents: 1000 })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, paymentMethod: 'pix', changeForCents: 100 })).toBeNull();
  });

  it('permite pedido de retirada sem endereço e sem taxa de entrega', () => {
    expect(
      validateOrderInput({
        ...VALID_ORDER,
        fulfillmentType: 'retirada',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        paymentMethod: 'pix',
      }),
    ).toBeNull();
  });
  it('permite item brinde (R$ 0,00) e valida limites de desconto no total', () => {
    expect(
      validateOrderInput({
        ...VALID_ORDER,
        fulfillmentType: 'retirada',
        address: { street: '', number: '', neighborhood: '', complement: '' },
        deliveryFeeCents: 0,
        items: [{ productId: 'p1', productName: 'Brinde', unitPriceCents: 0, isGift: true, quantity: 1, notes: '' }],
        paymentMethod: 'pix',
        changeForCents: null,
      }),
    ).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, discountCents: 500, paymentMethod: 'pix', changeForCents: null })).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, discountCents: 5000, paymentMethod: 'pix', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, discountCents: -200, paymentMethod: 'pix', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', paymentMethod: '99', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'pix', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', appNetProfitCents: 1800, discountCents: 200, paymentMethod: '99', changeForCents: 2000 })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'loja', paymentMethod: 'ifood', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'ifood', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'ifood', changeForCents: null, appCustomerPaidCents: 2800 })).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'ifood', appNetProfitCents: 2500, discountCents: 200, paymentMethod: 'ifood', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'ifood', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'ifood', changeForCents: null, appCustomerPaidCents: -10 })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'ifood', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'dinheiro', changeForCents: null, appCustomerPaidCents: 3000 })).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: 'ifood', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'dinheiro', changeForCents: 5000, appCustomerPaidCents: 3000 })).toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'dinheiro', changeForCents: null })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'dinheiro', changeForCents: null, appCustomerPaidCents: 0 })).not.toBeNull();
    expect(validateOrderInput({ ...VALID_ORDER, channel: '99', appNetProfitCents: 1800, discountCents: 200, paymentMethod: 'dinheiro', changeForCents: 2500, appCustomerPaidCents: 3000 })).not.toBeNull();
  });
});
