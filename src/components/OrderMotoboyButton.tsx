import { Bike } from 'lucide-react';
import type { Order } from '@/src/types/order';

interface OrderMotoboyButtonProps {
  order: Order;
  hasMotoboys: boolean;
  canEdit: boolean;
  onSelectMotoboy: (order: Order) => void;
}

/** Botão compacto no card de delivery da fila para selecionar ou trocar o motoboy do pedido. */
export function OrderMotoboyButton({
  order, hasMotoboys, canEdit, onSelectMotoboy,
}: OrderMotoboyButtonProps) {
  if (order.fulfillmentType === 'retirada' || order.status === 'cancelado') return null;

  const hasAssigned = Boolean(order.motoboyName);
  const disabled = !canEdit || !hasMotoboys;
  const label = hasAssigned ? order.motoboyName! : 'Motoboy';
  const title = !hasMotoboys
    ? 'Nenhum motoboy lançado nos gastos do dia'
    : !canEdit
      ? 'Apenas administradores podem trocar o motoboy após a taxa ser somada'
      : hasAssigned
        ? `Trocar motoboy (atual: ${order.motoboyName})`
        : 'Selecionar motoboy';

  return (
    <button
      type="button"
      onClick={() => onSelectMotoboy(order)}
      disabled={disabled}
      title={title}
      aria-label={hasAssigned ? `Trocar motoboy do pedido #${order.orderNumber}` : `Selecionar motoboy do pedido #${order.orderNumber}`}
      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors ${
        disabled
          ? 'cursor-not-allowed border-[#E6E2DC] bg-[#FAF9F6] text-[#9A8F87]'
          : hasAssigned
            ? 'border-sky-200 bg-sky-50 text-sky-800 hover:border-sky-400 hover:bg-sky-100'
            : 'border-[#E6E2DC] bg-[#FAF9F6] text-[#1E1916] hover:border-[#B73116] hover:bg-[#FDF2EE] hover:text-[#B73116]'
      }`}
    >
      <Bike className="h-3.5 w-3.5 shrink-0" />
      <span className="max-w-[110px] truncate">{label}</span>
    </button>
  );
}
