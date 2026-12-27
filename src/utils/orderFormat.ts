import type { Product, ProductCategory } from '@/src/types/catalog';
import type { FulfillmentType, OrderAddress, OrderChannel, OrderItem, OrderStatus, PaymentMethod } from '@/src/types/order';

/** Ordem padrão das categorias na exibição e na impressão da comanda. */
export const PRODUCT_CATEGORY_ORDER: readonly ProductCategory[] = [
  'esfiha_salgada',
  'esfiha_doce',
  'bebida',
  'combo',
  'outros',
];

/** Rótulos legíveis para as categorias do cardápio. */
export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  esfiha_salgada: 'Esfiha Salgada',
  esfiha_doce: 'Esfiha Doce',
  bebida: 'Bebida',
  combo: 'Combo',
  outros: 'Outros',
};

/** Grupo de itens do pedido pertencentes à mesma categoria do cardápio. */
export interface OrderItemCategoryGroup {
  category: ProductCategory;
  items: OrderItem[];
}

/** Rótulos legíveis para as modalidades de entrega. */
export const FULFILLMENT_TYPE_LABELS: Record<FulfillmentType, string> = {
  delivery: 'Delivery',
  retirada: 'Retirada',
};

/** Rótulos legíveis para os canais de venda do pedido. */
export const ORDER_CHANNEL_LABELS: Record<OrderChannel, string> = {
  loja: 'Loja',
  '99': '99',
  ifood: 'iFood',
};

/** Rótulos legíveis para as formas de pagamento. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao_credito: 'Cartão de Crédito',
  cartao_debito: 'Cartão de Débito',
  a_prazo: 'A prazo',
};

/** Rótulos legíveis para os status da fila de pedidos. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  em_preparo: 'Em preparo',
  saiu_para_entrega: 'Saiu para entrega',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

/**
 * Monta uma linha legível com rua, número, bairro e complemento do endereço.
 */
export function formatAddressLine(address: OrderAddress): string {
  const streetPart = [address.street.trim(), address.number.trim()].filter(Boolean).join(', ');
  const parts = [streetPart, address.neighborhood.trim(), address.complement.trim()].filter(Boolean);
  return parts.join(' - ');
}

/**
 * Resume os itens do pedido em uma única linha para visualização rápida na fila.
 */
export function formatItemsSummary(items: readonly OrderItem[]): string {
  return items.map((item) => `${item.quantity}x ${item.productName}`).join(', ');
}

/**
 * Agrupa os itens do pedido por categoria usando o catálogo atual,
 * mantendo a ordem relativa dentro de cada categoria e a ordem padrão entre elas.
 * Produtos ausentes no catálogo caem em "outros".
 */
export function groupOrderItemsByCategory(
  items: readonly OrderItem[],
  products: readonly Pick<Product, 'id' | 'category'>[] = [],
): OrderItemCategoryGroup[] {
  if (items.length === 0) return [];
  if (products.length === 0) return [{ category: 'outros', items: [...items] }];

  const categoryByProductId = new Map<string, ProductCategory>();
  for (const product of products) {
    categoryByProductId.set(product.id, product.category);
  }

  const buckets = new Map<ProductCategory, OrderItem[]>();
  for (const item of items) {
    const category = categoryByProductId.get(item.productId) ?? 'outros';
    const existing = buckets.get(category);
    if (existing) existing.push(item);
    else buckets.set(category, [item]);
  }

  return PRODUCT_CATEGORY_ORDER
    .filter((category) => (buckets.get(category)?.length ?? 0) > 0)
    .map((category) => ({ category, items: buckets.get(category)! }));
}
