/** Formas de pagamento aceitas no balcão e delivery. */
export type PaymentMethod =
  | 'pix'
  | 'dinheiro'
  | 'cartao_credito'
  | 'cartao_debito';

/** Estados do ciclo de vida do pedido na fila do dia. */
export type OrderStatus =
  | 'em_preparo'
  | 'saiu_para_entrega'
  | 'concluido'
  | 'cancelado';

/** Largura suportada para bobina térmica de comanda. */
export type ReceiptWidth = '58mm' | '80mm';

/**
 * Snapshot do item vendido no momento do pedido.
 * Preserva nome e preço unitário mesmo se o catálogo for alterado depois.
 */
export interface OrderItem {
  productId: string;
  productName: string;
  unitPriceCents: number;
  originalUnitPriceCents?: number;
  isGift?: boolean;
  quantity: number;
  notes: string;
}

/** Endereço completo para entrega manual com suporte a CEP e cidade. */
export interface OrderAddress {
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  cep?: string;
  city?: string;
  state?: string;
}

/** Modalidade de entrega do pedido: delivery ou retirada no balcão. */
export type FulfillmentType = 'delivery' | 'retirada';

/** Registro completo de pedido armazenado no Firestore. */
export interface Order {
  id: string;
  orderNumber: string;
  operationDate: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: OrderAddress;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  changeDueCents: number;
  notes: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Payload validado enviado pelo formulário de lançamento de pedido. */
export interface OrderInput {
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: OrderAddress;
  deliveryFeeCents: number;
  discountCents?: number;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  notes: string;
}

/** Rascunho temporário de pedido salvo em localStorage. */
export interface OrderDraft {
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: OrderAddress;
  selectedZoneId: string;
  customFeeText: string;
  paymentMethod: PaymentMethod;
  changeForText: string;
  discountText: string;
  notes: string;
  customerDeliveryNotes?: string;
}

/** Metadados do pedido existente aberto em uma aba para edição. */
export interface EditingOrderMeta {
  id: string;
  orderNumber: string;
  operationDate: string;
  ownerId: string;
  createdAt: string;
}

/** Aba individual de novo pedido em preenchimento (ou edição de pedido reaberto). */
export interface OrderDraftTab {
  id: string;
  fallbackLabel: string;
  draft: OrderDraft;
  editingOrder?: EditingOrderMeta;
}

/** Estado persistido das múltiplas abas abertas em Novo Pedido. */
export interface OrderTabsState {
  tabs: OrderDraftTab[];
  activeTabId: string | null;
  nextSequence: number;
}

/** Resumo consolidado das taxas de entrega do dia para conferência e impressão térmica. */
export interface DailyFeesReport {
  date: string;
  orders: Order[];
  totalFeesCents: number;
}
