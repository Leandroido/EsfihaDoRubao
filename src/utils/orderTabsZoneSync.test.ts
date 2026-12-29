import { describe, expect, it } from 'vitest';
import type { DeliveryZone } from '@/src/types/catalog';
import type { OrderTabsState } from '@/src/types/order';
import { EMPTY_ORDER_DRAFT } from './orderDraftHelpers';
import { reconcileDraftZone, reconcileOrderTabsWithZones } from './orderTabsZoneSync';

const ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

describe('orderTabsZoneSync', () => {
  it('vincula bairro equivalente quando selectedZoneId está vazio ou em taxa avulsa compatível', () => {
    const emptyZoneDraft = {
      ...EMPTY_ORDER_DRAFT,
      selectedZoneId: '',
      address: { ...EMPTY_ORDER_DRAFT.address, neighborhood: 'Jd. América' },
    };
    expect(reconcileDraftZone(emptyZoneDraft, ZONES)).toMatchObject({
      selectedZoneId: 'z1',
      customFeeText: '',
      address: expect.objectContaining({ neighborhood: 'Jardim América' }),
    });

    const matchingCustomDraft = {
      ...EMPTY_ORDER_DRAFT,
      selectedZoneId: 'custom',
      customFeeText: '8,00',
      address: { ...EMPTY_ORDER_DRAFT.address, neighborhood: 'jardim america' },
    };
    expect(reconcileDraftZone(matchingCustomDraft, ZONES)).toMatchObject({
      selectedZoneId: 'z1',
      customFeeText: '',
    });

    const differentCustomDraft = {
      ...EMPTY_ORDER_DRAFT,
      selectedZoneId: 'custom',
      customFeeText: '12,00',
      address: { ...EMPTY_ORDER_DRAFT.address, neighborhood: 'Jardim América' },
    };
    expect(reconcileDraftZone(differentCustomDraft, ZONES)).toBe(differentCustomDraft);
  });

  it('reconcilia abas abertas preservando referência quando nada muda', () => {
    const state: OrderTabsState = {
      activeTabId: 't1',
      nextSequence: 2,
      tabs: [
        {
          id: 't1',
          fallbackLabel: 'Pedido 1',
          draft: { ...EMPTY_ORDER_DRAFT, selectedZoneId: '', address: { ...EMPTY_ORDER_DRAFT.address, neighborhood: 'Jd America' } },
        },
        {
          id: 't2',
          fallbackLabel: 'Pedido 2',
          draft: { ...EMPTY_ORDER_DRAFT, fulfillmentType: 'retirada', address: { ...EMPTY_ORDER_DRAFT.address, neighborhood: 'Jd America' } },
        },
      ],
    };
    const reconciled = reconcileOrderTabsWithZones(state, ZONES);
    expect(reconciled.tabs[0].draft.selectedZoneId).toBe('z1');
    expect(reconciled.tabs[1].draft.selectedZoneId).toBe('');
    expect(reconcileOrderTabsWithZones(reconciled, ZONES)).toBe(reconciled);
  });
});
