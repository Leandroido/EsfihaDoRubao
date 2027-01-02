import type { DeliveryRegion, ProductCategory } from './catalog';
import type { OrderChannel, PaymentMethod } from './order';
import type { StaffRole } from './staff';

/** Resumo diário de vendas, custo de ingredientes e lucro estimado em centavos. */
export interface SalesDaySummary {
  dateIso: string;
  ordersCount: number;
  revenueCents: number;
  itemsRevenueCents: number;
  deliveryFeeCents: number;
  costCents: number;
  packagingCostCents: number;
  profitCents: number;
  itemsCount: number;
  itemsWithCostCount: number;
}

/** Consumo consolidado de uma regra de embalagem no período para controle de estoque. */
export interface PackagingUsageSummary {
  ruleId: string;
  name: string;
  category: ProductCategory;
  maxUnits: number;
  quantity: number;
  totalCostCents: number;
}

/** Consolidado por produto vendido no período com quantidade, faturamento e lucro. */
export interface SoldItemSummary {
  key: string;
  productId: string;
  productName: string;
  quantity: number;
  revenueCents: number;
  costCents: number | null;
  profitCents: number | null;
  hasCost: boolean;
}

/** Relatório consolidado de vendas e itens vendidos em um intervalo de datas. */
export interface SalesPeriodReport {
  startDate: string;
  endDate: string;
  ordersCount: number;
  canceledCount: number;
  deliveryCount: number;
  pickupCount: number;
  totalRevenueCents: number;
  itemsRevenueCents: number;
  deliveryFeeCents: number;
  totalDiscountCents: number;
  totalCostCents: number;
  totalPackagingCostCents: number;
  totalCmvCents: number;
  totalProfitCents: number;
  averageTicketCents: number;
  totalItemsQty: number;
  itemsWithCostQty: number;
  dailyRows: SalesDaySummary[];
  soldItems: SoldItemSummary[];
  packagingUsage: PackagingUsageSummary[];
  paymentTotals: Record<PaymentMethod, number>;
  /** Média real de preparo em minutos considerando pedidos com readyAt gravado. */
  averagePrepMinutes: number | null;
  prepSamplesCount: number;
  /** Média real de entrega em minutos considerando pedidos com dispatchedAt e deliveredAt gravados. */
  averageDeliveryMinutes: number | null;
  deliverySamplesCount: number;
}

/** Consolidado de diárias pagas à equipe agrupado por cargo. */
export interface StaffRoleReportRow {
  role: StaffRole;
  label: string;
  shiftsCount: number;
  totalPaidCents: number;
  grossRevenueSharePct: number | null;
}

/** Consolidado individual por membro da equipe, incluindo taxas de entrega para motoboys. */
export interface StaffPersonReportRow {
  key: string;
  name: string;
  role: StaffRole;
  shiftsCount: number;
  totalPaidCents: number;
  averageShiftCents: number;
  inactiveShiftsCount: number;
  deliveriesCount: number;
  deliveryFeesCents: number;
}

/** Relatório consolidado de custo com equipe e taxas de entrega no período. */
export interface StaffPeriodReport {
  roles: StaffRoleReportRow[];
  people: StaffPersonReportRow[];
  totalShiftsCount: number;
  totalPaidCents: number;
  grossRevenueSharePct: number | null;
  unassignedDeliveriesCount: number;
  unassignedDeliveryFeesCents: number;
  totalDeliveriesCount: number;
  totalDeliveryFeesCents: number;
}

/** Consolidado financeiro de pedidos válidos por canal de origem. */
export interface ChannelReportRow {
  channel: OrderChannel;
  ordersCount: number;
  grossRevenueCents: number;
  retainedOrDiscountCents: number;
  netRevenueCents: number;
  averageTicketCents: number;
}

/** Relatório consolidado por canal e por meio de pagamento no período. */
export interface ChannelsPaymentsReport {
  channels: ChannelReportRow[];
  totals: Omit<ChannelReportRow, 'channel'>;
  paymentTotals: Record<PaymentMethod, number>;
  paymentCounts: Record<PaymentMethod, number>;
  totalReceivedCents: number;
}

/** Comparativo de volume, participação e faturamento para Delivery ou Retirada. */
export interface FulfillmentBreakdownRow {
  count: number;
  sharePct: number;
  revenueCents: number;
}

/** Métricas consolidadas por bairro para análise de rotas, prazos e taxas. */
export interface NeighborhoodReportRow {
  key: string;
  neighborhood: string;
  region: DeliveryRegion | null;
  ordersCount: number;
  deliveryFeesCents: number;
  averageDeliveryMinutes: number | null;
  deliverySamplesCount: number;
  estimatedDeliveryMinutes: number | null;
}

/** Relatório de logística: Delivery vs. Retirada e ranking por bairro. */
export interface NeighborhoodPeriodReport {
  totalOrdersCount: number;
  delivery: FulfillmentBreakdownRow;
  pickup: FulfillmentBreakdownRow;
  neighborhoods: NeighborhoodReportRow[];
}

/** Métricas de uma faixa horária ou dia da semana com flag de gargalo na bancada. */
export interface PeakBucketRow {
  key: string;
  label: string;
  ordersCount: number;
  itemsQty: number;
  revenueCents: number;
  averagePrepMinutes: number | null;
  prepSamplesCount: number;
  isBottleneck: boolean;
}

/** Relatório consolidado de horários e dias de pico no período. */
export interface PeakHoursReport {
  totalOrdersCount: number;
  totalItemsQty: number;
  hourlyRows: PeakBucketRow[];
  weekdayRows: PeakBucketRow[];
}

/** Classificação ABC segundo participação acumulada no lucro bruto (ou faturamento). */
export type AbcClass = 'A' | 'B' | 'C';

/** Linha individual de produto classificado na Curva ABC. */
export interface AbcProductRow {
  key: string;
  productName: string;
  quantity: number;
  revenueCents: number;
  profitCents: number | null;
  hasCost: boolean;
  sharePct: number;
  cumulativePct: number;
  abcClass: AbcClass;
}

/** Relatório consolidado da Curva ABC de produtos vendidos no período. */
export interface AbcProductsReport {
  basis: 'profit' | 'revenue';
  totalBasisCents: number;
  items: AbcProductRow[];
  counts: Record<AbcClass, number>;
}

/** Perfil consolidado de cliente para o ranking VIP e recompra (> 30 dias sem pedir). */
export interface CustomerCrmRow {
  phoneKey: string;
  name: string;
  phone: string;
  ordersCount: number;
  totalSpentCents: number;
  lastOrderDate: string;
  daysSinceLastOrder: number;
  whatsappUrl: string;
}

/** Relatório consolidado de CRM com Top Clientes e Clientes Sumidos. */
export interface CustomerCrmReport {
  totalTrackedCustomers: number;
  topCustomers: CustomerCrmRow[];
  inactiveCustomers: CustomerCrmRow[];
}
