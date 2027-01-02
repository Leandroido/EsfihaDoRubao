import type { DeliveryZoneInput, IngredientInput, ProductInput } from '@/src/types/catalog';
import type { OrderInput } from '@/src/types/order';
import type { StoreSettingsInput } from '@/src/types/settings';
import { validateIngredientList, validateOrderItems, validateProductComponents } from './arrayValidation';
import { normalizePhoneDigits } from './customerLookup';
import { buildOrderTotals, calculateAppSaleTotalCents } from './orderMath';

/** Limites de tamanho sincronizados com firebase-blueprint.json e firestore.rules. */
export const VALIDATION_LIMITS = {
  productCodeMax: 20, productNameMax: 80, ingredientNameMax: 80, neighborhoodMax: 80, customerNameMax: 80,
  customerPhoneMax: 30, streetMax: 120, numberMax: 20, complementMax: 120, notesMax: 300, itemNotesMax: 120,
  maxItemsPerOrder: 40, maxIngredientsPerProduct: 40, maxComponentsPerProduct: 40, maxPriceCents: 1_000_000,
  pixKeyMax: 120, pixMerchantNameMax: 25, pixMerchantCityMax: 15,
} as const;

/** Normaliza e trunca texto para respeitar os limites do schema. */
export const sanitizeText = (value: string, maxLength: number): string => String(value ?? '').trim().slice(0, maxLength);
/** Valida os dados de cadastro/edição de ingrediente (simples ou composto). */
export function validateIngredientInput(input: IngredientInput): string | null {
  const name = input.name.trim();
  if (name.length < 2) return 'Informe o nome do ingrediente (mínimo 2 caracteres).';
  if (name.length > VALIDATION_LIMITS.ingredientNameMax) return 'Nome do ingrediente muito longo.';
  if (input.isComposite) {
    if (!input.components || input.components.length === 0) return 'Adicione ao menos um ingrediente para formar o insumo composto.';
    if (input.components.length > VALIDATION_LIMITS.maxIngredientsPerProduct) return 'Limite máximo de 40 insumos por ingrediente composto.';
    if (!input.yieldQuantity || !Number.isFinite(input.yieldQuantity) || input.yieldQuantity <= 0 || input.yieldQuantity > 100_000) return 'Informe o rendimento válido do ingrediente composto.';
  }
  if (input.components) { const err = validateIngredientList(input.components); if (err) return err; }
  if (!Number.isInteger(input.costCents) || input.costCents < 0) return 'Informe um preço de custo válido.';
  if (input.costCents > VALIDATION_LIMITS.maxPriceCents) return 'Preço acima do limite permitido.';
  return null;
}

/** Valida os dados de cadastro/edição de produto. Retorna mensagem de erro ou null. */
export function validateProductInput(input: ProductInput): string | null {
  if (input.code && input.code.trim().length > VALIDATION_LIMITS.productCodeMax) return 'Código do produto deve ter até 20 caracteres.';
  const name = input.name.trim();
  if (name.length < 2) return 'Informe o nome do produto (mínimo 2 caracteres).';
  if (name.length > VALIDATION_LIMITS.productNameMax) return 'Nome do produto muito longo.';
  if (!Number.isInteger(input.priceCents) || input.priceCents <= 0) return 'Informe um preço válido maior que zero.';
  if (input.priceCents > VALIDATION_LIMITS.maxPriceCents) return 'Preço acima do limite permitido.';
  if (input.ingredients && input.ingredients.length > VALIDATION_LIMITS.maxIngredientsPerProduct) return 'Limite máximo de 40 ingredientes por produto.';
  if (input.ingredients) { const err = validateIngredientList(input.ingredients); if (err) return err; }
  if (input.isComposite && (!input.components || input.components.length === 0)) return 'Adicione ao menos um produto para formar o item composto.';
  if (input.components && input.components.length > VALIDATION_LIMITS.maxComponentsPerProduct) return 'Limite máximo de 40 itens por produto composto.';
  if (input.components) { const err = validateProductComponents(input.components); if (err) return err; }
  return null;
}

/** Valida os dados de cadastro/edição de taxa de entrega. */
export function validateDeliveryZoneInput(input: DeliveryZoneInput): string | null {
  const neighborhood = input.neighborhood.trim();
  if (neighborhood.length < 2) return 'Informe o nome do bairro (mínimo 2 caracteres).';
  if (neighborhood.length > VALIDATION_LIMITS.neighborhoodMax) return 'Nome do bairro muito longo.';
  if (!Number.isInteger(input.feeCents) || input.feeCents < 0) return 'Taxa de entrega não pode ser negativa.';
  if (input.feeCents > VALIDATION_LIMITS.maxPriceCents) return 'Taxa acima do limite permitido.';
  return null;
}

/** Valida as configurações Pix da loja. */
export function validateStoreSettingsInput(input: StoreSettingsInput): string | null {
  if (input.pixKey.trim().length > VALIDATION_LIMITS.pixKeyMax) return 'Chave Pix muito longa.';
  if (input.pixMerchantName.trim().length > VALIDATION_LIMITS.pixMerchantNameMax) return 'Nome do recebedor deve ter até 25 caracteres.';
  if (input.pixMerchantCity.trim().length > VALIDATION_LIMITS.pixMerchantCityMax) return 'Cidade do recebedor deve ter até 15 caracteres.';
  return null;
}

/** Valida o pedido completo antes de gravar no Firestore. */
export function validateOrderInput(input: OrderInput): string | null {
  if (input.items.length === 0) return 'Adicione ao menos um item ao pedido.';
  if (input.items.length > VALIDATION_LIMITS.maxItemsPerOrder) return 'Limite de itens por pedido atingido.';
  const itemsError = validateOrderItems(input.items);
  if (itemsError) return itemsError;
  if (input.channel !== undefined && input.channel !== 'loja' && input.channel !== '99' && input.channel !== 'ifood') return 'Canal do pedido inválido.';
  const isApp = input.channel === '99' || input.channel === 'ifood';
  const isAppCash = isApp && input.paymentMethod === 'dinheiro';
  if (!['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'a_prazo', '99', 'ifood'].includes(input.paymentMethod)) return 'Forma de pagamento inválida.';
  if (isApp && input.paymentMethod !== input.channel && !isAppCash) return 'A forma de pagamento deve ser o aplicativo selecionado ou dinheiro na entrega.';
  if (!isApp && (input.paymentMethod === '99' || input.paymentMethod === 'ifood')) return 'Forma de pagamento inválida para pedidos da loja.';
  if (isApp && !isAppCash && input.changeForCents !== null) return 'Pedidos pagos pelo app não aceitam troco.';
  const validCents = (v: number | undefined) => v !== undefined && Number.isInteger(v) && v >= 0 && v <= 10_000_000;
  if (isApp && !validCents(input.appNetProfitCents)) return 'Informe o valor presumido para pedidos 99/iFood.';
  if (input.appCustomerPaidCents !== undefined && !validCents(input.appCustomerPaidCents)) return 'Informe um valor válido para o valor pago pelo cliente no app.';
  if (isAppCash && (!validCents(input.appCustomerPaidCents) || (input.appCustomerPaidCents ?? 0) <= 0)) return 'Informe o valor a cobrar do cliente em dinheiro.';
  const isPickup = input.fulfillmentType === 'retirada', feeCents = isPickup ? 0 : input.deliveryFeeCents, discount = input.discountCents ?? 0;
  if (!isPickup && (!input.address.street.trim() || !input.address.number.trim() || !input.address.neighborhood.trim())) return 'Preencha rua, número e bairro para entrega.';
  if (!Number.isInteger(feeCents) || feeCents < 0) return 'Taxa de entrega inválida.';
  if (!Number.isInteger(discount) || (!isApp && discount < 0) || discount < -10_000_000) return 'Desconto inválido.';
  const changeBase = isAppCash ? (input.appCustomerPaidCents ?? 0) : undefined;
  const { subtotalCents, totalCents } = buildOrderTotals(input.items, feeCents, input.paymentMethod, input.changeForCents, discount, isApp, changeBase);
  if (discount > subtotalCents + feeCents) return 'Desconto não pode ser maior que o total do pedido.';
  if (isApp && totalCents !== calculateAppSaleTotalCents(input.appNetProfitCents!)) return 'O total do pedido 99/iFood deve corresponder ao valor presumido/repasse.';
  if (input.paymentMethod === 'a_prazo' && !input.customerName.trim()) return 'Informe o nome do cliente para vendas a prazo.';
  if (input.paymentMethod === 'a_prazo' && normalizePhoneDigits(input.customerPhone).length < 8) return 'Informe um telefone válido para vendas a prazo.';
  if (!isApp && input.appNetProfitCents !== undefined && !validCents(input.appNetProfitCents)) return 'Informe um valor válido para o valor presumido do app.';
  if (input.paymentMethod === 'dinheiro' && input.changeForCents !== null && input.changeForCents < (changeBase ?? totalCents)) return 'O valor "Troco para" deve ser maior ou igual ao valor a cobrar.';
  return null;
}
