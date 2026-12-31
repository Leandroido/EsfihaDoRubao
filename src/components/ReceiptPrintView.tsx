import type { CSSProperties } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Product } from '@/src/types/catalog';
import type { Order, ReceiptWidth } from '@/src/types/order';
import { buildGoogleMapsDirectionUrl, DEFAULT_CITY, DEFAULT_STATE } from '@/src/utils/addressUtils';
import { formatCents } from '@/src/utils/currency';
import { formatDateBr, formatTimeFromIso } from '@/src/utils/date';
import { formatAddressLine, groupOrderItemsByCategory, ORDER_CHANNEL_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderFormat';
import { isAppOrderChannel } from '@/src/utils/orderMath';
import { ReceiptItemsSection } from './ReceiptItemsSection';

interface ReceiptPrintViewProps {
  order: Order | null;
  products?: readonly Pick<Product, 'id' | 'category'>[];
  width: ReceiptWidth;
  leftMarginMm?: number;
  contentWidthMm?: number;
  fontSizePx?: number;
  preview?: boolean;
}

/** Comanda limpa otimizada para bobina térmica (58mm/80mm) com QR Code offline do Google Maps. */
export function ReceiptPrintView({ order, products = [], width, leftMarginMm = 2, contentWidthMm, fontSizePx, preview = false }: ReceiptPrintViewProps) {
  if (!order) return null;

  const is58 = width === '58mm';
  const effectiveWidthMm = contentWidthMm ?? (is58 ? 44 : 72);
  const effectiveFontSizePx = fontSizePx ?? (is58 ? 10 : 11);
  const widthClass = is58 ? 'receipt-paper-58 max-w-full box-border' : 'receipt-paper-80 max-w-full box-border';
  const previewPadding = is58 ? 'p-1.5' : 'p-2.5';
  const containerClass = preview
    ? `${widthClass} mx-auto border border-dashed border-neutral-400 bg-white ${previewPadding} font-mono leading-snug text-black shadow-sm break-words [overflow-wrap:anywhere]`
    : `print-only hidden ${widthClass} bg-white font-mono leading-snug text-black break-words [overflow-wrap:anywhere]`;
  const receiptStyle = {
    '--receipt-left-margin': `${leftMarginMm}mm`,
    '--receipt-width': `${effectiveWidthMm}mm`,
    '--receipt-font-size': `${effectiveFontSizePx}px`,
  } as CSSProperties;

  const isPickup = order.fulfillmentType === 'retirada';
  const hasAddress = !isPickup && Boolean(order.address.street.trim() || order.address.neighborhood.trim());
  const mapsUrl = hasAddress ? buildGoogleMapsDirectionUrl(order.address) : '';
  const resolvedCity = order.address.city?.trim() || DEFAULT_CITY;
  const resolvedState = order.address.state?.trim() || DEFAULT_STATE;
  const cityLabel = [resolvedCity, resolvedState].filter(Boolean).join(' - ');
  const itemGroups = groupOrderItemsByCategory(order.items, products);

  return (
    <article className={containerClass} style={receiptStyle} aria-label="Comanda térmica do pedido">
      <div className="border-b border-dashed border-black pb-2 text-center">
        <h2 className="text-[1.25em] font-bold tracking-tight">ESFIHA DO RUBÃO</h2>
        <p className="text-[0.85em] tracking-wider">DESDE 1982</p>
        <div className="my-1.5 border-2 border-black bg-black px-2 py-1 text-center text-white [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <p className="text-[1.8em] font-black tracking-wider leading-tight">PEDIDO #{order.orderNumber}</p>
        </div>
        <p>{formatDateBr(order.operationDate)} · {formatTimeFromIso(order.createdAt)}</p>
      </div>

      {(order.customerName || order.customerPhone) && (
        <div className="border-b border-dashed border-black py-1.5">
          {order.customerName && <p className="font-semibold">Cliente: {order.customerName}</p>}
          {order.customerPhone && <p>Tel: {order.customerPhone}</p>}
        </div>
      )}

      <div className="border-b border-dashed border-black py-1.5">
        {isPickup ? (
          <p className="font-bold">RETIRADA NO BALCÃO</p>
        ) : (
          <>
            <p className="font-bold">ENTREGA</p>
            <p className="font-semibold">{formatAddressLine(order.address)}</p>
            {cityLabel && <p>{cityLabel}</p>}
            {order.address.cep && <p>CEP: {order.address.cep}</p>}
            {order.address.complement && <p className="mt-0.5 font-bold">Ref.: {order.address.complement}</p>}
          </>
        )}
      </div>

      <ReceiptItemsSection order={order} itemGroups={itemGroups} isPickup={isPickup} />

      <div className="space-y-0.5 py-1.5">
        {isAppOrderChannel(order.channel) ? (
          order.paymentMethod === 'dinheiro' ? (
            <>
              <p>
                <span className="font-bold">Pagamento:</span> {ORDER_CHANNEL_LABELS[order.channel]} — Cobrar em <span className="font-bold">DINHEIRO</span>{typeof order.appCustomerPaidCents === 'number' ? `: ${formatCents(order.appCustomerPaidCents)}` : ''}
              </p>
              {order.changeForCents !== null && order.changeForCents > 0 && order.changeDueCents > 0 && (
                <p className="font-bold">Troco p/ {formatCents(order.changeForCents)} -&gt; levar {formatCents(order.changeDueCents)}</p>
              )}
            </>
          ) : (
            <p><span className="font-bold">Pagamento:</span> {ORDER_CHANNEL_LABELS[order.channel]} — Pago pelo app (Não cobrar na entrega)</p>
          )
        ) : (
          <>
            <p><span className="font-bold">Pagamento:</span> {PAYMENT_METHOD_LABELS[order.paymentMethod]}</p>
            {order.paymentMethod === 'dinheiro' && order.changeForCents !== null && (
              <>
                <p>Troco para: {formatCents(order.changeForCents)}</p>
                <p className="font-bold">Levar troco: {formatCents(order.changeDueCents)}</p>
              </>
            )}
          </>
        )}
        {order.notes && (
          <p className="mt-1 border-t border-dashed border-black pt-1">
            <span className="font-bold">Obs:</span> {order.notes}
          </p>
        )}
      </div>

      {hasAddress && (
        <div className="flex flex-col items-center border-t border-dashed border-black py-2 text-center">
          <QRCodeSVG
            value={mapsUrl}
            size={is58 ? 90 : 110}
            level="M"
            fgColor="#000000"
            bgColor="#FFFFFF"
            role="img"
            aria-label="QR Code para abrir rota no Google Maps"
          />
          <p className="mt-1.5 text-[0.85em] font-semibold">Escaneie para abrir rota no Maps</p>
        </div>
      )}

      <p className="border-t border-dashed border-black pt-2 text-center text-[95%]">
        Obrigado pela preferência!
      </p>
    </article>
  );
}
