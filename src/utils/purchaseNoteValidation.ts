import type { PurchaseNoteInput, PurchaseNoteItem, UnitConversion } from '@/src/types/catalog';
import { convertQuantity } from './unitConversion';
import { VALIDATION_LIMITS } from './validation';

/** Parâmetros para cálculo de custo unitário normalizado na unidade base do ingrediente. */
export interface NormalizedUnitCostParams {
  totalPriceCents: number;
  packageQuantity: number;
  packageUnit: string;
  baseUnit: string;
  conversions?: UnitConversion[];
}

/**
 * Calcula o custo unitário normalizado (centavos por unidade base do ingrediente) a partir do
 * preço total pago e da quantidade/unidade da embalagem. Retorna null se não houver conversão válida.
 */
export function calculateNormalizedUnitCostCents(params: NormalizedUnitCostParams): number | null {
  const { totalPriceCents, packageQuantity, packageUnit, baseUnit, conversions = [] } = params;
  if (!Number.isInteger(totalPriceCents) || totalPriceCents < 0 || totalPriceCents > 100_000_000) {
    return null;
  }
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0 || packageQuantity > 1_000_000) {
    return null;
  }
  const convertedQty = convertQuantity(packageQuantity, packageUnit, baseUnit, conversions);
  if (convertedQty === null || !Number.isFinite(convertedQty) || convertedQty <= 0) {
    return null;
  }
  return Math.round(totalPriceCents / convertedQty);
}

/** Valida os campos opcionais de embalagem e preço total de um item da nota de compra. */
function isValidOptionalPackageFields(item: PurchaseNoteItem): boolean {
  if (item.brand !== undefined && item.brand.trim().length > 60) return false;
  if (
    item.packageQuantity !== undefined &&
    (!Number.isFinite(item.packageQuantity) || item.packageQuantity <= 0 || item.packageQuantity > 1_000_000)
  ) {
    return false;
  }
  if (item.packageUnit !== undefined) {
    const unitLen = item.packageUnit.trim().length;
    if (unitLen < 1 || unitLen > 12) return false;
  }
  if (
    item.totalPriceCents !== undefined &&
    (!Number.isInteger(item.totalPriceCents) || item.totalPriceCents < 0 || item.totalPriceCents > 100_000_000)
  ) {
    return false;
  }
  return true;
}

/** Valida os campos de uma nota de compra antes de gravar o lote no Firestore. */
export function validatePurchaseNoteInput(input: PurchaseNoteInput): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.noteDate.trim())) {
    return 'Informe uma data válida para a nota de compra.';
  }
  if (input.supplier.trim().length > 80) {
    return 'Nome do fornecedor deve ter até 80 caracteres.';
  }
  if (input.notes.trim().length > 200) {
    return 'Observações da nota devem ter até 200 caracteres.';
  }
  if (input.items.length === 0) {
    return 'Adicione ao menos um ingrediente na nota de compra.';
  }
  if (input.items.length > 60) {
    return 'Limite máximo de 60 itens por nota de compra.';
  }
  const invalidItem = input.items.find(
    (item) =>
      item.ingredientName.trim().length < 1 ||
      !Number.isInteger(item.newCostCents) ||
      item.newCostCents < 0 ||
      item.newCostCents > VALIDATION_LIMITS.maxPriceCents ||
      !isValidOptionalPackageFields(item),
  );
  if (invalidItem) {
    return 'Informe um preço unitário e embalagem válidos para todos os itens da nota.';
  }
  return null;
}
