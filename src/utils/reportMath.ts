import type { Product } from '@/src/types/catalog';
import type { Order, OrderItem, PaymentMethod } from '@/src/types/order';
import type { PackagingUsageSummary, SalesDaySummary, SalesPeriodReport, SoldItemSummary } from '@/src/types/report';
import { getProductIngredientCostCents } from './ingredientMath';
import { calculateDurationMinutes } from './prepTimeMath';
import { mergeOrderPackagingUsage, sortPackagingUsage } from './reportPackagingMath';

function buildProductCostLookups(products: readonly Product[]) {
  const productsById = new Map(products.map((p) => [p.id, p]));
  const byId = new Map<string, number>();
  const byName = new Map<string, number>();
  for (const product of products) {
    const costCents = getProductIngredientCostCents(product, productsById);
    if (costCents === null) continue;
    byId.set(product.id, costCents);
    byName.set(product.name.trim().toLowerCase(), costCents);
  }
  return { byId, byName };
}

function mergeSoldItem(map: Map<string, SoldItemSummary>, item: OrderItem, qty: number, rev: number, unitCost: number | null) {
  const key = item.productId || item.productName.trim().toLowerCase();
  const hasCost = unitCost !== null;
  const cost = hasCost ? unitCost * qty : 0;
  const profit = hasCost ? rev - cost : 0;
  const prev = map.get(key);
  if (!prev) {
    map.set(key, { key, productId: item.productId, productName: item.productName, quantity: qty, revenueCents: rev, costCents: hasCost ? cost : null, profitCents: hasCost ? profit : null, hasCost });
    return;
  }
  prev.quantity += qty; prev.revenueCents += rev;
  if (prev.hasCost && hasCost && prev.costCents !== null && prev.profitCents !== null) {
    prev.costCents += cost; prev.profitCents += profit;
  } else {
    prev.hasCost = false; prev.costCents = null; prev.profitCents = null;
  }
}

/** Consolida vendas, custos, lucro estimado, ranking de itens e tempos médios reais no período. */
export function buildSalesPeriodReport(orders: readonly Order[], products: readonly Product[], startDate: string, endDate: string): SalesPeriodReport {
  const { byId, byName } = buildProductCostLookups(products);
  const dailyMap = new Map<string, SalesDaySummary>(), itemsMap = new Map<string, SoldItemSummary>(), packagingMap = new Map<string, PackagingUsageSummary>();
  const paymentTotals: Record<PaymentMethod, number> = { pix: 0, dinheiro: 0, cartao_credito: 0, cartao_debito: 0, a_prazo: 0, '99': 0, ifood: 0 };
  let ordersCount = 0, canceledCount = 0, deliveryCount = 0, pickupCount = 0;
  let totalRevenueCents = 0, itemsRevenueCents = 0, deliveryFeeCents = 0, totalDiscountCents = 0, totalCostCents = 0, totalPackagingCostCents = 0, totalProfitCents = 0, totalItemsQty = 0, itemsWithCostQty = 0;
  let prepSum = 0, prepSamplesCount = 0, deliverySum = 0, deliverySamplesCount = 0;

  for (const order of orders) {
    if (order.status === 'cancelado') { canceledCount += 1; continue; }
    ordersCount += 1;
    if (order.fulfillmentType === 'retirada') pickupCount += 1;
    else deliveryCount += 1;
    totalRevenueCents += order.totalCents; itemsRevenueCents += order.subtotalCents;
    deliveryFeeCents += order.deliveryFeeCents; paymentTotals[order.paymentMethod] += order.totalCents;

    const prepMin = calculateDurationMinutes(order.createdAt, order.readyAt);
    if (prepMin !== null) { prepSum += prepMin; prepSamplesCount += 1; }
    const delMin = calculateDurationMinutes(order.dispatchedAt, order.deliveredAt);
    if (delMin !== null) { deliverySum += delMin; deliverySamplesCount += 1; }

    const day = dailyMap.get(order.operationDate) ?? { dateIso: order.operationDate, ordersCount: 0, revenueCents: 0, itemsRevenueCents: 0, deliveryFeeCents: 0, costCents: 0, packagingCostCents: 0, profitCents: 0, itemsCount: 0, itemsWithCostCount: 0 };
    day.ordersCount += 1; day.revenueCents += order.totalCents; day.itemsRevenueCents += order.subtotalCents; day.deliveryFeeCents += order.deliveryFeeCents;
    const orderPkgCost = mergeOrderPackagingUsage(packagingMap, order);
    totalPackagingCostCents += orderPkgCost; day.packagingCostCents += orderPkgCost; totalProfitCents -= orderPkgCost; day.profitCents -= orderPkgCost;

    const orderDiscount = Math.trunc(order.discountCents ?? 0);
    totalDiscountCents += orderDiscount;
    let orderCostItemsRev = 0, orderTotalQty = 0, orderCostQty = 0;
    for (const item of order.items) {
      const qty = Math.max(0, Math.trunc(item.quantity));
      const itemRev = Math.max(0, Math.trunc(item.unitPriceCents)) * qty;
      const unitCost = byId.get(item.productId) ?? byName.get(item.productName.trim().toLowerCase()) ?? null;
      totalItemsQty += qty; day.itemsCount += qty; orderTotalQty += qty;
      if (unitCost !== null) {
        const itemCost = unitCost * qty; const itemProfit = itemRev - itemCost;
        orderCostItemsRev += itemRev; orderCostQty += qty; itemsWithCostQty += qty; totalCostCents += itemCost; totalProfitCents += itemProfit;
        day.itemsWithCostCount += qty; day.costCents += itemCost; day.profitCents += itemProfit;
      }
      mergeSoldItem(itemsMap, item, qty, itemRev, unitCost);
    }
    if (orderCostQty > 0 && orderDiscount !== 0) {
      const share = orderCostQty === orderTotalQty || order.subtotalCents <= 0 ? orderDiscount : Math.round(orderDiscount * (orderCostItemsRev / order.subtotalCents));
      totalProfitCents -= share; day.profitCents -= share;
    }
    dailyMap.set(order.operationDate, day);
  }
  return {
    startDate, endDate, ordersCount, canceledCount, deliveryCount, pickupCount, totalRevenueCents, itemsRevenueCents,
    deliveryFeeCents, totalDiscountCents, totalCostCents, totalPackagingCostCents, totalCmvCents: totalCostCents + totalPackagingCostCents, totalProfitCents, totalItemsQty, itemsWithCostQty, paymentTotals,
    averageTicketCents: ordersCount > 0 ? Math.round(totalRevenueCents / ordersCount) : 0,
    averagePrepMinutes: prepSamplesCount > 0 ? Math.round(prepSum / prepSamplesCount) : null, prepSamplesCount,
    averageDeliveryMinutes: deliverySamplesCount > 0 ? Math.round(deliverySum / deliverySamplesCount) : null, deliverySamplesCount,
    dailyRows: [...dailyMap.values()].sort((a, b) => b.dateIso.localeCompare(a.dateIso)),
    soldItems: [...itemsMap.values()].sort((a, b) => b.quantity - a.quantity || b.revenueCents - a.revenueCents || a.productName.localeCompare(b.productName, 'pt-BR')),
    packagingUsage: sortPackagingUsage(packagingMap),
  };
}
