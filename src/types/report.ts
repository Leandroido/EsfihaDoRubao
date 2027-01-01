import type { ProductCategory } from './catalog';
import type { PaymentMethod } from './order';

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
