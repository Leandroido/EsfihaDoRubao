import type { Order } from '@/src/types/order';
import { getLocalDateIso } from './date';

/**
 * Monta um pedido sintético compacto exclusivo para conferência visual e teste
 * rápido da impressora térmica (largura, margem esquerda, fonte e corte).
 */
export function buildTestPrintOrder(ownerId = 'teste'): Order {
  const nowIso = new Date().toISOString();
  return {
    id: 'teste-impressao',
    orderNumber: 'TESTE',
    operationDate: getLocalDateIso(),
    status: 'em_preparo',
    channel: 'loja',
    fulfillmentType: 'retirada',
    items: [
      {
        productId: 'teste-item',
        productName: 'Esfiha Carne (Teste)',
        unitPriceCents: 650,
        originalUnitPriceCents: 650,
        quantity: 1,
        notes: 'Conferir margem e corte',
      },
    ],
    customerName: 'Teste de Impressão',
    customerPhone: '',
    address: { street: '', number: '', neighborhood: '', complement: '' },
    subtotalCents: 650,
    deliveryFeeCents: 0,
    totalCents: 650,
    paymentMethod: 'pix',
    changeForCents: null,
    changeDueCents: 0,
    notes: 'Impressão rápida para ajuste de bobina.',
    ownerId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}
