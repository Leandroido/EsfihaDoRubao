import { Fragment } from 'react';
import type { Order } from '@/src/types/order';
import { formatCents } from '@/src/utils/currency';
import type { OrderItemCategoryGroup } from '@/src/utils/orderFormat';
import { calculateItemSubtotalCents, isAppOrderChannel } from '@/src/utils/orderMath';

interface ReceiptItemsSectionProps {
  order: Order;
  itemGroups: OrderItemCategoryGroup[];
  isPickup: boolean;
}

/**
 * Renderiza a lista de itens agrupados por categoria e o resumo financeiro da comanda térmica.
 * Em pedidos de aplicativo (99/iFood), oculta preços dos itens/taxas e exibe apenas o TOTAL pago no app quando informado.
 */
export function ReceiptItemsSection({ order, itemGroups, isPickup }: ReceiptItemsSectionProps) {
  const isAppOrder = isAppOrderChannel(order.channel) || isAppOrderChannel(order.paymentMethod);
  const appCustomerTotalCents = isAppOrder && typeof order.appCustomerPaidCents === 'number' ? order.appCustomerPaidCents : null;

  return (
    <>
      <div className="border-b border-dashed border-black py-1.5">
        <p className="mb-1 font-bold">ITENS</p>
        {itemGroups.map((group, groupIdx) => (
          <Fragment key={group.category}>
            {groupIdx > 0 && <hr className="my-1.5 border-0 border-t border-black" />}
            <ul className="space-y-1">
              {group.items.map((item, idx) => (
                <li key={`${item.productId}-${idx}`}>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="min-w-0 flex-1 font-semibold">{item.quantity}x {item.productName}</span>
                    {!isAppOrder && (
                      <span className="shrink-0 tabular-nums">
                        {item.isGift || item.unitPriceCents === 0 ? 'BRINDE' : formatCents(calculateItemSubtotalCents(item))}
                      </span>
                    )}
                  </div>
                  {item.notes && <p className="pl-3 text-[95%]">Obs: {item.notes}</p>}
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </div>

      {!isAppOrder ? (
        <div className="space-y-0.5 border-b border-dashed border-black py-1.5">
          <div className="flex justify-between gap-2">
            <span>Subtotal</span>
            <span className="shrink-0 tabular-nums">{formatCents(order.subtotalCents)}</span>
          </div>
          {!isPickup && (
            <div className="flex justify-between gap-2">
              <span>Taxa de entrega</span>
              <span className="shrink-0 tabular-nums">{formatCents(order.deliveryFeeCents)}</span>
            </div>
          )}
          {(order.discountCents ?? 0) > 0 && (
            <div className="flex justify-between gap-2">
              <span>Desconto</span>
              <span className="shrink-0 tabular-nums">-{formatCents(order.discountCents ?? 0)}</span>
            </div>
          )}
          {(order.discountCents ?? 0) < 0 && (
            <div className="flex justify-between gap-2">
              <span>Acréscimo</span>
              <span className="shrink-0 tabular-nums">+{formatCents(Math.abs(order.discountCents ?? 0))}</span>
            </div>
          )}
          <div className="flex justify-between gap-2 pt-0.5 text-[1.15em] font-bold">
            <span>TOTAL</span>
            <span className="shrink-0 tabular-nums">{formatCents(order.totalCents)}</span>
          </div>
        </div>
      ) : appCustomerTotalCents !== null && (
        <div className="border-b border-dashed border-black py-1.5">
          <div className="flex justify-between gap-2 text-[1.15em] font-bold">
            <span>TOTAL</span>
            <span className="shrink-0 tabular-nums">{formatCents(appCustomerTotalCents)}</span>
          </div>
        </div>
      )}
    </>
  );
}
