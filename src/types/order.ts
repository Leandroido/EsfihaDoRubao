import type { PackagingBreakdownItem } from './packaging';

/** Formas de pagamento aceitas no balcão e delivery. */
export type PaymentMethod =
  | 'pix'
  | 'dinheiro'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'a_prazo'
  | '99'
  | 'ifood';

/** Formas aceitas para quitar uma venda feita a prazo. */
export type SettledPaymentMethod = Exclude<PaymentMethod, 'a_prazo' | '99' | 'ifood'>;

/** Estados do ciclo de vida do pedido na fila do dia. */
export type OrderStatus =
  | 'em_preparo'
  | 'pronto'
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

/** Canal de origem do pedido: Loja (Esfiha do Rubão), 99 ou iFood. */
export type OrderChannel = 'loja' | '99' | 'ifood';

/** Registro completo de pedido armazenado no Firestore. */
export interface Order {
  id: string;
  orderNumber: string;
  operationDate: string;
  status: OrderStatus;
  channel?: OrderChannel;
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: OrderAddress;
  subtotalCents: number;
  deliveryFeeCents: number;
  discountCents?: number;
  appNetProfitCents?: number;
  appCustomerPaidCents?: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  creditPaid?: boolean;
  creditPaidAt?: string | null;
  creditSettledMethod?: SettledPaymentMethod | null;
  changeForCents: number | null;
  changeDueCents: number;
  notes: string;
  motoboyExpenseTypeId?: string | null;
  motoboyName?: string | null;
  /** Custo total de embalagens calculado e congelado na criação do pedido (em centavos). */
  packagingCostCents?: number;
  /** Detalhamento das embalagens utilizadas por categoria no momento do pedido. */
  packagingBreakdown?: PackagingBreakdownItem[];
  ownerId: string;
  /** Momento em que o pedido ficou pronto para saída/retirada (ISO ou epoch ms). */
  readyAt?: string | number;
  /** Momento em que o motoboy saiu para entrega (ISO ou epoch ms). */
  dispatchedAt?: string | number;
  /** Momento em que o pedido foi efetivamente entregue ao cliente (ISO ou epoch ms). */
  deliveredAt?: string | number;
  /** Previsão total estimada (preparo + entrega) em minutos registrada para o pedido. */
  estimatedTotalMinutes?: number;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Previsão consolidada de tempo da cozinha e da rota de entrega. */
export interface OrderEtaInfo {
  etaMinutes?: number;
  prepMinutes?: number;
  deliveryMinutes?: number;
  usedDefaultZone?: boolean;
}

/** Payload validado enviado pelo formulário de lançamento de pedido. */
export interface OrderInput {
  channel?: OrderChannel;
  fulfillmentType: FulfillmentType;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: OrderAddress;
  deliveryFeeCents: number;
  discountCents?: number;
  appNetProfitCents?: number;
  appCustomerPaidCents?: number;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  notes: string;
  estimatedTotalMinutes?: number;
  /** Data operacional YYYY-MM-DD do turno ativo (quando aberta, sobrepõe o relógio local). */
  operationDate?: string;
  /** Custo total de embalagens calculado no momento da gravação do pedido (em centavos). */
  packagingCostCents?: number;
  /** Detalhamento das embalagens utilizadas por categoria no momento da gravação. */
  packagingBreakdown?: PackagingBreakdownItem[];
}

/** Rascunho temporário de pedido salvo em localStorage. */
export interface OrderDraft {
  channel?: OrderChannel;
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
  appNetProfitText?: string;
  appCustomerPaidText?: string;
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
  paymentMethod?: PaymentMethod;
  creditPaid?: boolean;
  motoboyExpenseTypeId?: string | null;
  motoboyName?: string | null;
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

/** Dados mínimos da diária de um motoboy em dailyStaff usados para somar diária + taxas no fechamento. */
export interface DailyFeesMotoboyEntry {
  staffMemberId: string;
  staffName: string;
  dailyRateCents: number;
}

/** Resumo consolidado das taxas de entrega e diárias de motoboys do dia para conferência e impressão térmica. */
export interface DailyFeesReport {
  date: string;
  orders: Order[];
  totalFeesCents: number;
  motoboys?: DailyFeesMotoboyEntry[];
}
