import { CheckCircle2, Clock, Pencil, Printer, RotateCcw, Store, Trash2, Truck, XCircle } from 'lucide-react';
import type { Order, OrderStatus } from '@/src/types/order';
import type { StoreSettings } from '@/src/types/settings';
import { formatCents } from '@/src/utils/currency';
import { formatTimeFromIso } from '@/src/utils/date';
import { formatAddressLine, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import { CopyRouteLinkButton } from './CopyRouteLinkButton';
import { OrderChannelBadge } from './OrderChannelPicker';
import { WhatsappSummaryButton } from './WhatsappSummaryButton';

interface OrderCardProps {
  order: Order;
  storeSettings?: StoreSettings | null;
  canDelete?: boolean;
  canReopen?: boolean;
  onChangeStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onPrint: (order: Order) => void;
  onEdit?: (order: Order) => void;
  onRequestDelete?: (order: Order) => void;
}

const STATUS_META: Record<OrderStatus, { className: string; Icon: typeof Clock }> = {
  em_preparo: { className: 'text-amber-800', Icon: Clock },
  saiu_para_entrega: { className: 'text-sky-800', Icon: Truck },
  concluido: { className: 'text-emerald-800', Icon: CheckCircle2 },
  cancelado: { className: 'text-stone-600', Icon: XCircle },
};

/** Card compacto de pedido na fila diária com ícones de edição/reimpressão/exclusão, itens em 2 colunas, cópias rápidas e ações coloridas. */
export function OrderCard({
  order,
  storeSettings = null,
  canDelete = false,
  canReopen = false,
  onChangeStatus,
  onPrint,
  onEdit,
  onRequestDelete,
}: OrderCardProps) {
  const { className, Icon } = STATUS_META[order.status];
  const isTerminal = order.status === 'concluido' || order.status === 'cancelado';
  const showEditAction = Boolean(onEdit) && (order.status === 'em_preparo' || order.status === 'saiu_para_entrega' || canReopen);
  const isPickup = order.fulfillmentType === 'retirada';
  const editLabel = order.status === 'em_preparo' ? 'Editar' : 'Reabrir e editar';

  return (
    <article className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex items-start justify-between gap-2 border-b border-[#F0EEE8] pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-mono text-base font-bold text-[#1E1916]">#{order.orderNumber}</h3>
            <OrderChannelBadge channel={order.channel} />
            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${className}`}>
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{ORDER_STATUS_LABELS[order.status]}</span>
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

        <div className="flex shrink-0 items-center gap-1.5">
          {showEditAction && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(order)}
              aria-label={editLabel}
              title={editLabel}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
            >
              {order.status === 'em_preparo' ? <Pencil className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => onPrint(order)}
            aria-label={`Reimprimir pedido #${order.orderNumber}`}
            title="Reimprimir comanda"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
          >
            <Printer className="h-4 w-4" />
          </button>
          {canDelete && onRequestDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete(order)}
              aria-label={`Excluir pedido #${order.orderNumber}`}
              title="Excluir pedido"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] text-[#5C534E] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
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
          {order.paymentMethod === 'a_prazo' && (
            <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${order.creditPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {order.creditPaid ? 'Pago' : 'Em aberto'}
            </span>
          )}
          {order.paymentMethod === 'dinheiro' && order.changeForCents !== null && (
            <><span className="mx-1.5" aria-hidden="true">·</span><span>Troco p/ {formatCents(order.changeForCents)} (levar {formatCents(order.changeDueCents)})</span></>
          )}
          {!isPickup && (<><span className="mx-1.5" aria-hidden="true">·</span><span>Entrega {formatCents(order.deliveryFeeCents)}</span></>)}
          {(order.discountCents ?? 0) > 0 && (<><span className="mx-1.5" aria-hidden="true">·</span><span className="text-[#B73116]">Desc. -{formatCents(order.discountCents ?? 0)}</span></>)}
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(order.totalCents)}</span>
          {(order.channel === '99' || order.channel === 'ifood') && (order.appNetProfitCents ?? 0) > 0 && (
            <><span className="mx-1.5" aria-hidden="true">·</span><span className="font-medium text-emerald-700">Repasse {formatCents(order.appNetProfitCents ?? 0)}</span></>
          )}
        </p>
        {order.notes && <p className="mt-1 text-[#44403C]">Obs geral: {order.notes}</p>}
      </div>

      <div className="mt-3.5 space-y-2">
        <div className="flex items-center gap-1.5">
          {!isPickup && (
            <CopyRouteLinkButton
              address={order.address}
              customerName={order.customerName}
              paymentMethod={order.paymentMethod}
              notes={order.notes}
              compact
            />
          )}
          <WhatsappSummaryButton
            compact
            summaryInput={{ ...order, pixKey: storeSettings?.pixKey, pixMerchantName: storeSettings?.pixMerchantName }}
          />
        </div>

        {!isTerminal && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!isPickup && order.status === 'em_preparo' && (
              <button
                type="button"
                onClick={() => onChangeStatus(order.id, 'saiu_para_entrega')}
                className="min-h-[40px] flex-1 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
              >
                Saiu para entrega
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeStatus(order.id, 'concluido')}
              className="min-h-[40px] flex-1 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Concluir
            </button>
            <button
              type="button"
              onClick={() => onChangeStatus(order.id, 'cancelado')}
              className="min-h-[40px] flex-1 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
