import type { ProductCategory } from '@/src/types/catalog';
import type { FulfillmentType, OrderAddress, OrderItem, OrderStatus, PaymentMethod } from '@/src/types/order';

/** Rótulos legíveis para as categorias do cardápio. */
export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  esfiha_salgada: 'Esfiha Salgada',
  esfiha_doce: 'Esfiha Doce',
  bebida: 'Bebida',
  combo: 'Combo',
  outros: 'Outros',
};

/** Rótulos legíveis para as modalidades de entrega. */
export const FULFILLMENT_TYPE_LABELS: Record<FulfillmentType, string> = {
  delivery: 'Delivery',
  retirada: 'Retirada',
};

/** Rótulos legíveis para as formas de pagamento. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  cartao_credito: 'Cartão de Crédito',
  cartao_debito: 'Cartão de Débito',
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
