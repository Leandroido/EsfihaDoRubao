import { CheckCircle2, Clock, PackageCheck, Pencil, Printer, RotateCcw, Store, Trash2, Truck, XCircle } from 'lucide-react';
import type { Order, OrderStatus } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents } from '@/src/utils/currency';
import { formatTimeFromIso } from '@/src/utils/date';
import { useOrderWaitTime } from '@/src/hooks/useOrderWaitTime';
import { formatAddressLine, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import { getOrderCardBorderClass } from '@/src/utils/orderTime';
import { CopyRouteLinkButton } from './CopyRouteLinkButton';
import { OrderChannelBadge } from './OrderChannelPicker';
import { OrderMotoboyButton } from './OrderMotoboyButton';
import { OrderStatusActions } from './OrderStatusActions';
import { OrderWaitTimeBadge } from './OrderWaitTimeBadge';
import { WhatsappSummaryButton } from './WhatsappSummaryButton';

interface OrderCardProps {
  order: Order;
  storeSettings?: StoreSettings | null;
  canDelete?: boolean;
  canReopen?: boolean;
  hasMotoboys?: boolean;
  nowMs?: number;
  onSelectMotoboy?: (order: Order) => void;
  onChangeStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onPrint: (order: Order) => void;
  onEdit?: (order: Order) => void;
  onRequestDelete?: (order: Order) => void;
}

const STATUS_META: Record<OrderStatus, { className: string; Icon: typeof Clock }> = {
  em_preparo: { className: 'text-amber-800', Icon: Clock },
  pronto: { className: 'rounded-md bg-teal-100 px-1.5 py-0.5 text-teal-800', Icon: PackageCheck },
  saiu_para_entrega: { className: 'text-sky-800', Icon: Truck },
  concluido: { className: 'text-emerald-800', Icon: CheckCircle2 },
  cancelado: { className: 'text-stone-600', Icon: XCircle },
};

/** Card compacto de pedido na fila diária com ações de status, motoboy, reimpressão e cópias rápidas. */
export function OrderCard({
  order, storeSettings = null, canDelete = false, canReopen = false,
  hasMotoboys = false, nowMs, onSelectMotoboy,
  onChangeStatus, onPrint, onEdit, onRequestDelete,
}: OrderCardProps) {
  const { className, Icon } = STATUS_META[order.status];
  const showEditAction = Boolean(onEdit) && (order.status === 'em_preparo' || order.status === 'saiu_para_entrega' || canReopen);
  const isPickup = order.fulfillmentType === 'retirada';
  const isAppOrder = order.channel === '99' || order.channel === 'ifood';
  const displayedTotalCents = isAppOrder && typeof order.appNetProfitCents === 'number' ? order.appNetProfitCents : order.totalCents;
  const editLabel = order.status === 'em_preparo' ? 'Editar' : 'Reabrir e editar';
  const waitTime = useOrderWaitTime(order.createdAt, order.status, order.completedAt ?? order.updatedAt, nowMs);
  const cardBorderClass = getOrderCardBorderClass(waitTime && !waitTime.isFinished ? waitTime.urgency : null);

  return (
    <article className={`relative w-full max-w-full min-w-0 overflow-hidden rounded-2xl bg-white p-3.5 pt-4 transition-colors sm:p-5 sm:pt-5 ${cardBorderClass}`}>
      <div className="absolute -top-px -right-px z-10">
        <OrderWaitTimeBadge
          waitTime={waitTime}
          estimatedTotalMinutes={order.estimatedTotalMinutes}
          className="rounded-tl-none rounded-br-none rounded-bl-2xl rounded-tr-2xl px-3 py-1.5 shadow-sm"
        />
      </div>
      <div className="flex items-start justify-between gap-2 border-b border-[#F0EEE8] pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-mono text-base font-bold text-[#1E1916]">#{order.orderNumber}</h3>
            <OrderChannelBadge channel={order.channel} />
            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${className}`}>
              <Icon className="h-3.5 w-3.5" /><span className="truncate">{ORDER_STATUS_LABELS[order.status]}</span>
            </span>
            {isPickup && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF2EE] px-1.5 py-0.5 text-[11px] font-semibold text-[#B73116]">
                <Store className="h-3 w-3" />Retirada
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-[#5C534E]">
            <span>{formatTimeFromIso(order.createdAt)}</span>
            {order.customerName && (<><span className="mx-1.5" aria-hidden="true">·</span><span>{order.customerName}</span></>)}
            {order.customerPhone && (<><span className="mx-1.5" aria-hidden="true">·</span><span className="font-mono tabular-nums">{order.customerPhone}</span></>)}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5 pt-8 sm:gap-2 sm:pt-9">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {showEditAction && onEdit && (
              <button type="button" onClick={() => onEdit(order)} aria-label={editLabel} title={editLabel} className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                {order.status === 'em_preparo' ? <Pencil className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
              </button>
            )}
            <button type="button" onClick={() => onPrint(order)} aria-label={`Reimprimir pedido #${order.orderNumber}`} title="Reimprimir comanda" className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]">
              <Printer className="h-4 w-4" />
            </button>
            {canDelete && onRequestDelete && (
              <button type="button" onClick={() => onRequestDelete(order)} aria-label={`Excluir pedido #${order.orderNumber}`} title="Excluir pedido" className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#5C534E] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-[#1E1916]">
        {order.items.map((item, idx) => (
          <li key={`${item.productId}-${idx}`} className="min-w-0">
            <span className="font-mono font-semibold tabular-nums">{item.quantity}x</span> {item.productName}
            {(item.isGift || item.unitPriceCents === 0) && <span className="ml-1.5 rounded bg-[#FDF2EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#B73116]">Brinde</span>}
            {item.notes && <span className="block pl-5 text-xs text-[#5C534E]">Obs: {item.notes}</span>}
          </li>
        ))}
      </ul>

      <div className="mt-3 border-t border-[#F0EEE8] pt-3 text-xs text-[#5C534E]">
        <p className="font-medium text-[#1E1916]">{isPickup ? 'Retirada no balcão' : formatAddressLine(order.address)}</p>
        <p className="mt-1">
          <span>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
          {isAppOrder && order.paymentMethod === 'dinheiro' && typeof order.appCustomerPaidCents === 'number' && (<><span className="mx-1.5" aria-hidden="true">·</span><span className="font-semibold text-[#B73116]">Cobrar {formatCents(order.appCustomerPaidCents)}</span></>)}
          {order.paymentMethod === 'a_prazo' && (<span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${order.creditPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{order.creditPaid ? 'Pago' : 'Em aberto'}</span>)}
          {order.paymentMethod === 'dinheiro' && order.changeForCents !== null && (<><span className="mx-1.5" aria-hidden="true">·</span><span>Troco p/ {formatCents(order.changeForCents)} (levar {formatCents(order.changeDueCents)})</span></>)}
          {!isPickup && (<><span className="mx-1.5" aria-hidden="true">·</span><span>Entrega {formatCents(order.deliveryFeeCents)}</span></>)}
          {order.motoboyName && (<><span className="mx-1.5" aria-hidden="true">·</span><span className="font-medium text-sky-800">Motoboy: {order.motoboyName}</span></>)}
          {(order.discountCents ?? 0) !== 0 && (<><span className="mx-1.5" aria-hidden="true">·</span><span className={(order.discountCents ?? 0) > 0 ? 'text-[#B73116]' : 'text-emerald-700'}>{(order.discountCents ?? 0) > 0 ? `Desc. -${formatCents(order.discountCents ?? 0)}` : `Acrésc. +${formatCents(Math.abs(order.discountCents ?? 0))}`}</span></>)}
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(displayedTotalCents)}</span>
        </p>
        {order.notes && <p className="mt-1 text-[#44403C]">Obs geral: {order.notes}</p>}
      </div>

      <div className="mt-3.5 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {!isPickup && (
            <CopyRouteLinkButton address={order.address} customerName={order.customerName} channel={order.channel} paymentMethod={order.paymentMethod} totalCents={displayedTotalCents} appCustomerPaidCents={order.appCustomerPaidCents} changeForCents={order.changeForCents} changeDueCents={order.changeDueCents} notes={order.notes} compact />
          )}
          <WhatsappSummaryButton compact summaryInput={{ ...order, pixKey: storeSettings?.pixKey, pixMerchantName: storeSettings?.pixMerchantName }} />
          {!isPickup && onSelectMotoboy && (
            <OrderMotoboyButton order={order} hasMotoboys={hasMotoboys} onSelectMotoboy={onSelectMotoboy} />
          )}
        </div>
        <OrderStatusActions orderId={order.id} status={order.status} isPickup={isPickup} onChangeStatus={onChangeStatus} />
      </div>
    </article>
  );
}
