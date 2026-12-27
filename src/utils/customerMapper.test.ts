import { describe, expect, it } from 'vitest';
import type { Order, OrderInput } from '@/src/types/order';
import {
  buildCustomerOrderUpdate,
  mapDocToCustomerRecord,
  sanitizeCustomerAddress,
  toCustomerLookupResult,
} from './customerMapper';

describe('customerMapper', () => {
  it('sanitiza endereço e omite opcionais vazios', () => {
    const clean = sanitizeCustomerAddress({
      street: '  Rua das Flores  ',
      number: ' 10 ',
      neighborhood: ' Centro ',
      complement: '  ',
      cep: '11660-000',
      city: '',
      state: 'SP',
    });
    expect(clean).toEqual({
      street: 'Rua das Flores',
      number: '10',
      neighborhood: 'Centro',
      complement: '',
      cep: '11660-000',
      state: 'SP',
    });
  });

  it('mapeia documento Firestore para CustomerRecord e converte para lookup', () => {
    const record = mapDocToCustomerRecord(
      '12991234567',
      {
        phone: '(12) 99123-4567',
        name: 'Maria',
        address: { street: 'Av. Brasil', number: '100', neighborhood: 'Centro', complement: '' },
        deliveryFeeCents: 700,
        deliveryNotes: 'Portão azul',
        ownerId: 'u1',
        createdAt: 't1',
        updatedAt: 't2',
      },
      (v) => String(v),
    );
    expect(record.phoneKey).toBe('12991234567');
    expect(record.createdAt).toBe('t1');
    expect(toCustomerLookupResult(record)).toEqual(
      expect.objectContaining({ customerName: 'Maria', source: 'customer', deliveryFeeCents: 700 }),
    );
  });

  it('converte pedido recente em CustomerLookupResult com source order', () => {
    const order = {
      customerPhone: '12991234567',
      customerName: 'João',
      address: { street: 'Rua A', number: '1', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 500,
    } as Order;
    expect(toCustomerLookupResult(order)).toEqual(
      expect.objectContaining({ customerName: 'João', source: 'order', deliveryNotes: '' }),
    );
  });

  it('preserva nome cadastrado e endereço anterior em retirada ao atualizar a partir de pedido', () => {
    const existing = {
      name: 'Maria Cadastrada',
      address: { street: 'Rua Antiga', number: '5', neighborhood: 'Centro', complement: '' },
      deliveryFeeCents: 600,
      deliveryNotes: 'Interfone 2',
    };
    const input: OrderInput = {
      fulfillmentType: 'retirada',
      items: [],
      customerName: 'Maria Digitada Errado',
      customerPhone: '12991234567',
      address: { street: '', number: '', neighborhood: '', complement: '' },
      deliveryFeeCents: 0,
      paymentMethod: 'a_prazo',
      changeForCents: null,
      notes: '',
    };
    const update = buildCustomerOrderUpdate(existing, input);
    expect(update.name).toBe('Maria Cadastrada');
    expect(update.address.street).toBe('Rua Antiga');
    expect(update.deliveryFeeCents).toBe(600);
    expect(update.deliveryNotes).toBe('Interfone 2');
  });

  it('preenche nome quando cliente cadastrado não tinha nome ainda', () => {
    const update = buildCustomerOrderUpdate(
      { name: '', address: {}, deliveryFeeCents: 0, deliveryNotes: '' },
      {
        fulfillmentType: 'delivery',
        items: [],
        customerName: 'Carlos',
        customerPhone: '12988887777',
        address: { street: 'Rua B', number: '20', neighborhood: 'Praia', complement: '' },
        deliveryFeeCents: 800,
        paymentMethod: 'pix',
        changeForCents: null,
        notes: '',
      },
      'Sem campainha',
    );
    expect(update.name).toBe('Carlos');
    expect(update.deliveryFeeCents).toBe(800);
    expect(update.deliveryNotes).toBe('Sem campainha');
  });
});
