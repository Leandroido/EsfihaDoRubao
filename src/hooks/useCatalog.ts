import { useEffect, useState } from 'react';
import { createDeliveryZone, deleteDeliveryZone, subscribeDeliveryZones, toggleDeliveryZoneActive, updateDeliveryZone } from '@/src/services/deliveryZoneService';
import { createIngredient, subscribeIngredients, toggleIngredientActive, updateIngredient } from '@/src/services/ingredientService';
import { assignMissingProductCodes, createProduct, recodeProductsByCategory, subscribeProducts, toggleProductActive, toggleProductUnavailable, updateProduct } from '@/src/services/productService';
import type { DeliveryZone, DeliveryZoneInput, Ingredient, IngredientInput, Product, ProductInput } from '@/src/types/catalog';
import { hasDuplicateProductCode } from '@/src/utils/productCode';
import { validateDeliveryZoneInput, validateIngredientInput, validateProductInput } from '@/src/utils/validation';
import { findZoneByNeighborhood } from '@/src/utils/zoneLookup';

/** Gerencia catálogo de produtos, ingredientes e taxas de entrega em tempo real. */
export function useCatalog(ownerId: string | undefined) {
  const [products, setProducts] = useState<Product[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId) { setProducts([]); setZones([]); setIngredients([]); setLoading(false); return; }
    setLoading(true);
    let doneCount = 0;
    const markDone = () => { doneCount += 1; if (doneCount >= 3) setLoading(false); };

    const unsubProducts = subscribeProducts(ownerId, (data) => { setProducts(data); markDone(); }, () => { setError('Erro ao carregar produtos.'); markDone(); });
    const unsubZones = subscribeDeliveryZones(ownerId, (data) => { setZones(data); markDone(); }, () => { setError('Erro ao carregar taxas de entrega.'); markDone(); });
    const unsubIngredients = subscribeIngredients((data) => { setIngredients(data); markDone(); }, () => { setError('Erro ao carregar ingredientes.'); markDone(); });
    return () => { unsubProducts(); unsubZones(); unsubIngredients(); };
  }, [ownerId]);

  const saveProduct = async (input: ProductInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validateProductInput(input);
    if (err) return err;
    if (hasDuplicateProductCode(products, input.code, editingId)) return 'Já existe outro produto cadastrado com este código.';
    try {
      if (editingId) await updateProduct(editingId, input);
      else await createProduct(ownerId, input);
      return null;
    } catch { return 'Erro ao salvar produto. Tente novamente.'; }
  };

  const generateMissingProductCodes = async () => {
    try { await assignMissingProductCodes(products); } catch { setError('Erro ao gerar códigos dos produtos.'); }
  };

  const recodeProductCodesByCategory = async (): Promise<{ count: number; error?: string }> => {
    try { return { count: await recodeProductsByCategory(products) }; }
    catch { const msg = 'Erro ao recadastrar códigos dos produtos.'; setError(msg); return { count: 0, error: msg }; }
  };

  const setProductActive = async (id: string, active: boolean) => {
    try { await toggleProductActive(id, active); } catch { setError('Erro ao atualizar produto.'); }
  };

  const setProductUnavailable = async (id: string, unavailable: boolean) => {
    try { await toggleProductUnavailable(id, unavailable); } catch { setError('Erro ao atualizar disponibilidade.'); }
  };

  const saveZone = async (input: DeliveryZoneInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validateDeliveryZoneInput(input);
    if (err) return err;
    const duplicate = findZoneByNeighborhood(zones, input.neighborhood);
    if (duplicate && duplicate.id !== editingId) return 'Já existe uma taxa cadastrada para este bairro.';
    try {
      if (editingId) await updateDeliveryZone(editingId, input);
      else await createDeliveryZone(ownerId, input);
      return null;
    } catch { return 'Erro ao salvar taxa de entrega. Tente novamente.'; }
  };

  const createZoneInline = async (input: DeliveryZoneInput): Promise<{ id?: string; error?: string }> => {
    if (!ownerId) return { error: 'Usuário não autenticado.' };
    const err = validateDeliveryZoneInput(input);
    if (err) return { error: err };
    if (findZoneByNeighborhood(zones, input.neighborhood)) return { error: 'Já existe uma taxa cadastrada para este bairro.' };
    try { return { id: await createDeliveryZone(ownerId, input) }; } catch { return { error: 'Erro ao cadastrar bairro.' }; }
  };

  const setZoneActive = async (id: string, active: boolean) => {
    try { await toggleDeliveryZoneActive(id, active); } catch { setError('Erro ao atualizar taxa.'); }
  };

  const deleteZone = async (id: string) => {
    try { await deleteDeliveryZone(id); } catch { setError('Erro ao excluir taxa de entrega.'); }
  };

  const saveIngredient = async (input: IngredientInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validateIngredientInput(input);
    if (err) return err;
    try {
      if (editingId) {
        const current = ingredients.find((item) => item.id === editingId);
        await updateIngredient(editingId, input, { ownerId, previousCostCents: current?.costCents, allIngredients: ingredients });
      } else { await createIngredient(ownerId, input); }
      return null;
    } catch { return 'Erro ao salvar ingrediente. Tente novamente.'; }
  };

  const createIngredientInline = async (input: IngredientInput): Promise<{ id?: string; error?: string }> => {
    if (!ownerId) return { error: 'Usuário não autenticado.' };
    const err = validateIngredientInput(input);
    if (err) return { error: err };
    try { return { id: await createIngredient(ownerId, input) }; } catch { return { error: 'Erro ao cadastrar ingrediente.' }; }
  };

  const setIngredientActive = async (id: string, active: boolean) => {
    try { await toggleIngredientActive(id, active); } catch { setError('Erro ao atualizar ingrediente.'); }
  };

  return {
    products, zones, ingredients, loading, error,
    saveProduct, generateMissingProductCodes, recodeProductCodesByCategory, setProductActive, setProductUnavailable, saveZone, createZoneInline, setZoneActive, deleteZone,
    saveIngredient, createIngredientInline, setIngredientActive,
  };
}
