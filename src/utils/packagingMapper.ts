import type { ProductCategory } from '@/src/types/catalog';
import type { PackagingRule, PackagingRuleInput } from '@/src/types/packaging';
import { sanitizeText } from './validation';

const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

/** Categorias válidas aceitas nas regras de embalagem. */
export const VALID_PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'esfiha_salgada',
  'esfiha_doce',
  'bebida',
  'combo',
  'outros',
];

function toIsoString(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  return typeof value === 'string' ? value : '';
}

function toSafeInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback;
}

/** Verifica se o valor informado corresponde a uma categoria válida de produto. */
export function isValidProductCategory(value: unknown): value is ProductCategory {
  return typeof value === 'string' && (VALID_PRODUCT_CATEGORIES as readonly string[]).includes(value);
}

/** Converte um documento bruto do Firestore em um objeto tipado `PackagingRule`. */
export function mapFirestoreDocToPackagingRule(id: string, data: Record<string, unknown>): PackagingRule {
  const ingredientId = typeof data.ingredientId === 'string' && ID_REGEX.test(data.ingredientId.trim())
    ? data.ingredientId.trim()
    : null;
  return {
    id,
    category: isValidProductCategory(data.category) ? data.category : 'outros',
    name: typeof data.name === 'string' ? data.name : '',
    maxUnits: Math.max(1, toSafeInt(data.maxUnits, 1)),
    unitCostCents: Math.max(0, toSafeInt(data.unitCostCents, 0)),
    ingredientId,
    active: Boolean(data.active ?? true),
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

/** Valida os campos de entrada de uma regra de embalagem antes da gravação. */
export function validatePackagingRuleInput(input: PackagingRuleInput): string | null {
  if (!isValidProductCategory(input.category)) return 'Categoria de embalagem inválida.';
  const name = sanitizeText(input.name, 80);
  if (name.length < 2) return 'Informe um nome com pelo menos 2 caracteres.';
  if (!Number.isInteger(input.maxUnits) || input.maxUnits < 1 || input.maxUnits > 10_000) {
    return 'A capacidade máxima deve ser um número inteiro entre 1 e 10.000.';
  }
  if (!Number.isInteger(input.unitCostCents) || input.unitCostCents < 0 || input.unitCostCents > 1_000_000) {
    return 'O custo unitário deve ser um valor inteiro válido em centavos.';
  }
  if (input.ingredientId !== null && !ID_REGEX.test(input.ingredientId.trim())) {
    return 'Identificador de insumo vinculado inválido.';
  }
  return null;
}

/** Monta o payload sanitizado para criação/atualização em `/packagingRules`. */
export function buildPackagingRulePayload(
  input: PackagingRuleInput,
  ownerId: string,
): Omit<PackagingRule, 'id' | 'createdAt' | 'updatedAt'> {
  const ingredientId = input.ingredientId && input.ingredientId.trim() ? input.ingredientId.trim() : null;
  return {
    category: input.category,
    name: sanitizeText(input.name, 80),
    maxUnits: Math.trunc(input.maxUnits),
    unitCostCents: Math.trunc(input.unitCostCents),
    ingredientId,
    active: Boolean(input.active),
    ownerId,
  };
}
