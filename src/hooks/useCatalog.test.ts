import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { createProductMock, createIngredientMock, toggleProductUnavailableMock, assignCodesMock, recodeCodesMock, deleteZoneMock } = vi.hoisted(() => ({
  createProductMock: vi.fn(async () => 'p1'),
  createIngredientMock: vi.fn(async () => 'i1'),
  toggleProductUnavailableMock: vi.fn(async () => undefined),
  assignCodesMock: vi.fn(async () => 1),
  recodeCodesMock: vi.fn(async () => 3),
  deleteZoneMock: vi.fn(async () => undefined),
}));

vi.mock('@/src/services/productService', () => ({
  subscribeProducts: vi.fn((_o: string, onData: (d: unknown[]) => void) => {
    onData([{ id: 'p0', code: '10', name: 'Existente', category: 'esfiha_salgada', priceCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]);
    return vi.fn();
  }),
  createProduct: createProductMock,
  assignMissingProductCodes: assignCodesMock,
  recodeProductsByCategory: recodeCodesMock,
  updateProduct: vi.fn(async () => undefined),
  toggleProductActive: vi.fn(async () => undefined),
  toggleProductUnavailable: toggleProductUnavailableMock,
}));
vi.mock('@/src/services/deliveryZoneService', () => ({
  subscribeDeliveryZones: vi.fn((_o: string, onData: (d: unknown[]) => void) => { onData([]); return vi.fn(); }),
  createDeliveryZone: vi.fn(async () => 'z1'),
  updateDeliveryZone: vi.fn(async () => undefined),
  toggleDeliveryZoneActive: vi.fn(async () => undefined),
  deleteDeliveryZone: deleteZoneMock,
}));
vi.mock('@/src/services/ingredientService', () => ({
  subscribeIngredients: vi.fn((onData: (d: unknown[]) => void) => { onData([]); return vi.fn(); }),
  createIngredient: createIngredientMock,
  updateIngredient: vi.fn(async () => undefined),
  toggleIngredientActive: vi.fn(async () => undefined),
}));

import { useCatalog } from './useCatalog';

describe('useCatalog', () => {
  it('valida, impede código duplicado e salva produto quando os dados estão corretos', async () => {
    const { result } = renderHook(() => useCatalog('u1'));
    let err: string | null = null;
    await act(async () => {
      err = await result.current.saveProduct({ name: 'X', category: 'esfiha_salgada', priceCents: 0, active: true });
    });
    expect(err).not.toBeNull();
    await act(async () => {
      err = await result.current.saveProduct({ code: '10', name: 'Calabresa', category: 'esfiha_salgada', priceCents: 700, active: true });
    });
    expect(err).toMatch(/código/i);
    await act(async () => {
      err = await result.current.saveProduct({ code: '11', name: 'Calabresa', category: 'esfiha_salgada', priceCents: 700, active: true });
    });
    expect(err).toBeNull();
    expect(createProductMock).toHaveBeenCalledTimes(1);
  });

  it('valida e salva ingrediente com preço de custo', async () => {
    const { result } = renderHook(() => useCatalog('u1'));
    let err: string | null = null;
    await act(async () => {
      err = await result.current.saveIngredient({ name: 'Carne', unit: 'kg', costCents: 3800, active: true });
    });
    expect(err).toBeNull();
    expect(createIngredientMock).toHaveBeenCalledTimes(1);
  });

  it('alterna indisponibilidade, gera códigos faltantes e recadastra códigos por categoria', async () => {
    const { result } = renderHook(() => useCatalog('u1'));
    let recodeResult: { count: number; error?: string } | undefined;
    await act(async () => {
      await result.current.setProductUnavailable('p1', true);
      await result.current.generateMissingProductCodes();
      recodeResult = await result.current.recodeProductCodesByCategory();
    });
    expect(toggleProductUnavailableMock).toHaveBeenCalledWith('p1', true);
    expect(assignCodesMock).toHaveBeenCalledTimes(1);
    expect(recodeCodesMock).toHaveBeenCalledTimes(1);
    expect(recodeResult).toEqual({ count: 3 });
  });

  it('exclui taxa de entrega ao chamar deleteZone', async () => {
    const { result } = renderHook(() => useCatalog('u1'));
    await act(async () => {
      await result.current.deleteZone('z1');
    });
    expect(deleteZoneMock).toHaveBeenCalledWith('z1');
  });

  it('impede cadastro duplicado de bairro em saveZone e createZoneInline', async () => {
    const { subscribeDeliveryZones } = await import('@/src/services/deliveryZoneService');
    vi.mocked(subscribeDeliveryZones).mockImplementationOnce((_o, onData) => {
      onData([{ id: 'z1', neighborhood: 'Jardim América', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' }]);
      return vi.fn();
    });
    const { result } = renderHook(() => useCatalog('u1'));
    let saveErr: string | null = null;
    let inlineRes: { id?: string; error?: string } = {};
    await act(async () => {
      saveErr = await result.current.saveZone({ neighborhood: 'Jd. América', feeCents: 700, active: true });
      inlineRes = await result.current.createZoneInline({ neighborhood: 'jardim america', feeCents: 0, active: true });
    });
    expect(saveErr).toMatch(/já existe/i);
    expect(inlineRes.error).toMatch(/já existe/i);
  });
});
