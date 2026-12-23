import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/catalog';
import {
  addProductToItems,
  decrementProductInItems,
  toggleItemGiftInItems,
  updateItemNoteInItems,
  updateItemUnitPriceInItems,
} from './orderDraftHelpers';

const PROD: Product = {
  id: 'p1', name: 'Esfiha Carne', category: 'esfiha_salgada', priceCents: 650,
  active: true, ownerId: 'u1', createdAt: '', updatedAt: '',
};

describe('orderDraftHelpers', () => {
  it('adiciona, incrementa, atualiza preço, marca brinde, restaura preço e remove ao zerar', () => {
    let items = addProductToItems([], PROD);
    items = addProductToItems(items, PROD);
    expect(items[0].quantity).toBe(2);

    items = updateItemUnitPriceInItems(items, 'p1', 500);
    expect(items[0].unitPriceCents).toBe(500);
    expect(items[0].isGift).toBe(false);

    items = toggleItemGiftInItems(items, 'p1');
    expect(items[0].unitPriceCents).toBe(0);
    expect(items[0].isGift).toBe(true);

    items = toggleItemGiftInItems(items, 'p1');
    expect(items[0].unitPriceCents).toBe(650);
    expect(items[0].isGift).toBe(false);

    items = updateItemNoteInItems(items, 'p1', 'bem assada');
    expect(items[0].notes).toBe('bem assada');

    items = decrementProductInItems(items, 'p1');
    expect(items[0].quantity).toBe(1);

    items = decrementProductInItems(items, 'p1');
    expect(items).toHaveLength(0);
  });
});
