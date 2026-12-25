import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { CustomerLookupResult } from '@/src/types/customer';
import type { OrderAddress, OrderInput } from '@/src/types/order';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';
import { db } from './firebaseConfig';
import { handleFirestoreError, OperationType } from './firestoreError';
import { findLatestOrderByPhone } from './orderService';

const COLLECTION_NAME = 'customers';

function sanitizeAddress(address: OrderAddress): OrderAddress {
  const clean: OrderAddress = {
    street: (address.street ?? '').trim().slice(0, 120),
    number: (address.number ?? '').trim().slice(0, 20),
    neighborhood: (address.neighborhood ?? '').trim().slice(0, 80),
    complement: (address.complement ?? '').trim().slice(0, 120),
  };
  const cep = (address.cep ?? '').trim().slice(0, 9);
  const city = (address.city ?? '').trim().slice(0, 80);
  const state = (address.state ?? '').trim().slice(0, 2);
  if (cep) clean.cep = cep;
  if (city) clean.city = city;
  if (state) clean.state = state;
  return clean;
}

/**
 * Busca cliente na coleção `customers` pelo telefone (O(1), sem limite de idade).
 * Se não encontrar, recorre ao histórico recente de pedidos para compatibilidade.
 */
export async function lookupCustomerByPhone(rawPhone: string): Promise<CustomerLookupResult | null> {
  const phoneKey = normalizePhoneDigits(rawPhone);
  if (phoneKey.length < 8) return null;

  if (phoneKey.length <= 15) {
    try {
      const snap = await getDoc(doc(db, COLLECTION_NAME, phoneKey));
      if (snap.exists()) {
        const data = snap.data();
        const addr = (data.address ?? {}) as Partial<OrderAddress>;
        return {
          customerPhone: String(data.phone ?? rawPhone),
          customerName: String(data.name ?? ''),
          address: {
            street: String(addr.street ?? ''),
            number: String(addr.number ?? ''),
            neighborhood: String(addr.neighborhood ?? ''),
            complement: String(addr.complement ?? ''),
            cep: addr.cep ? String(addr.cep) : '',
            city: addr.city ? String(addr.city) : '',
            state: addr.state ? String(addr.state) : '',
          },
          deliveryFeeCents: typeof data.deliveryFeeCents === 'number' ? data.deliveryFeeCents : 0,
          deliveryNotes: String(data.deliveryNotes ?? ''),
          source: 'customer',
        };
      }
    } catch {
      // Fallback para pedidos recentes se offline ou erro transitório.
    }
  }

  const order = await findLatestOrderByPhone(rawPhone);
  if (!order) return null;
  return {
    customerPhone: order.customerPhone,
    customerName: order.customerName,
    address: {
      street: order.address.street ?? '',
      number: order.address.number ?? '',
      neighborhood: order.address.neighborhood ?? '',
      complement: order.address.complement ?? '',
      cep: order.address.cep ?? '',
      city: order.address.city ?? '',
      state: order.address.state ?? '',
    },
    deliveryFeeCents: order.deliveryFeeCents,
    deliveryNotes: '',
    source: 'order',
  };
}

/**
 * Cria ou atualiza o cadastro persistente do cliente ao salvar um pedido com telefone válido.
 * Preserva endereço anterior quando o novo pedido for retirada.
 */
export async function upsertCustomerFromOrder(
  ownerId: string,
  input: OrderInput,
  deliveryNotes?: string,
): Promise<void> {
  const phoneKey = normalizePhoneDigits(input.customerPhone);
  if (!ownerId || phoneKey.length < 8 || phoneKey.length > 15) return;

  const ref = doc(db, COLLECTION_NAME, phoneKey);
  const phone = input.customerPhone.trim().slice(0, 30);
  const cleanName = input.customerName.trim().slice(0, 80);
  const isDelivery = input.fulfillmentType === 'delivery';
  const cleanNotes = deliveryNotes !== undefined ? deliveryNotes.trim().slice(0, 300) : undefined;

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data();
      const existingAddr = sanitizeAddress((existing.address ?? {}) as OrderAddress);
      const nextAddress = isDelivery ? sanitizeAddress(input.address) : existingAddr;
      const nextFeeCents = isDelivery
        ? Math.min(1_000_000, Math.max(0, Math.trunc(input.deliveryFeeCents)))
        : typeof existing.deliveryFeeCents === 'number'
          ? existing.deliveryFeeCents
          : 0;
      const nextName = cleanName || String(existing.name ?? '').slice(0, 80);
      const nextNotes = cleanNotes !== undefined ? cleanNotes : String(existing.deliveryNotes ?? '').slice(0, 300);

      await updateDoc(ref, {
        phone,
        name: nextName,
        address: nextAddress,
        deliveryFeeCents: nextFeeCents,
        deliveryNotes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(ref, {
      phoneKey,
      phone,
      name: cleanName,
      address: sanitizeAddress(input.address),
      deliveryFeeCents: isDelivery
        ? Math.min(1_000_000, Math.max(0, Math.trunc(input.deliveryFeeCents)))
        : 0,
      deliveryNotes: cleanNotes ?? '',
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `${COLLECTION_NAME}/${phoneKey}`);
    } catch {
      // Não bloqueia o pedido caso o cadastro secundário de cliente falhe.
    }
  }
}
