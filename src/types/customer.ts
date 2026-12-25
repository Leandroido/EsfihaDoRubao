import type { OrderAddress } from './order';

/** Registro persistente de cliente salvo na coleção `customers` indexado pelo telefone. */
export interface CustomerRecord {
  phoneKey: string;
  phone: string;
  name: string;
  address: OrderAddress;
  deliveryFeeCents: number;
  deliveryNotes: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Resultado unificado de busca de cliente por telefone (coleção própria ou último pedido). */
export interface CustomerLookupResult {
  customerPhone: string;
  customerName: string;
  address: OrderAddress;
  deliveryFeeCents: number;
  deliveryNotes: string;
  source: 'customer' | 'order';
}
