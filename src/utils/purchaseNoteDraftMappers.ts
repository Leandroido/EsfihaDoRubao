import type { DraftNoteRow } from '@/src/components/PurchaseNoteItemsList';
import type { Ingredient, PurchaseNoteItem, UnitConversion } from '@/src/types/catalog';
import { formatCentsToInput, parseReaisToCents } from './currency';
import type { ParsedNfeItem } from './nfeXmlParser';
import { calculateNormalizedUnitCostCents } from './purchaseNoteValidation';

/** Calcula o custo unitário normalizado de um item de rascunho com fallback por divisão direta. */
export function computeDraftUnitCost(
  totalPriceCents: number,
  packageQuantity: number,
  pkgUnit: string,
  baseUnit: string,
  conversions: UnitConversion[],
): number {
  return calculateNormalizedUnitCostCents({
    totalPriceCents, packageQuantity, packageUnit: pkgUnit, baseUnit, conversions,
  }) ?? Math.round(totalPriceCents / Math.max(packageQuantity, 0.0001));
}

/** Converte itens extraídos de XML NF-e em linhas editáveis para revisão antes de salvar. */
export function buildDraftRowsFromNfe(items: ParsedNfeItem[], conversions: UnitConversion[]): DraftNoteRow[] {
  const stamp = Date.now();
  return items.map((item, idx) => {
    const unitCost = computeDraftUnitCost(item.totalPriceCents, item.packageQuantity, item.packageUnit, item.unit, conversions);
    return {
      localKey: `xml-${stamp}-${idx}`, ingredientId: item.ingredientId, ingredientName: item.ingredientName,
      unit: item.unit, previousCostCents: item.previousCostCents, newCostCents: unitCost, isNew: item.isNew,
      packageQuantity: item.packageQuantity, packageUnit: item.packageUnit, totalPriceCents: item.totalPriceCents,
      supplierAlias: item.supplierAlias, xmlDescription: item.xmlDescription, xmlMatchStatus: item.matchStatus,
      priceText: formatCentsToInput(unitCost),
    };
  });
}

/** Atualiza o vínculo de ingrediente e recalcula o custo unitário de uma linha importada de XML. */
export function relinkXmlDraftRow(row: DraftNoteRow, target: Ingredient | undefined, conversions: UnitConversion[]): DraftNoteRow {
  const baseUnit = target ? target.unit : (row.packageUnit ?? row.unit);
  const nextCost = row.totalPriceCents !== undefined && row.packageQuantity !== undefined && row.packageUnit
    ? computeDraftUnitCost(row.totalPriceCents, row.packageQuantity, row.packageUnit, baseUnit, conversions)
    : row.newCostCents;
  return {
    ...row,
    ingredientId: target?.id ?? '',
    ingredientName: target?.name ?? (row.xmlDescription ?? row.ingredientName),
    unit: baseUnit,
    previousCostCents: target ? target.costCents : null,
    isNew: !target,
    newCostCents: nextCost,
    priceText: formatCentsToInput(nextCost),
  };
}

/** Converte linhas editadas do rascunho em itens persistíveis da nota de compra. */
export function mapDraftRowsToItems(rows: DraftNoteRow[]): PurchaseNoteItem[] {
  return rows.map((row) => ({
    ingredientId: row.ingredientId, ingredientName: row.ingredientName, unit: row.unit,
    previousCostCents: row.previousCostCents, newCostCents: parseReaisToCents(row.priceText) ?? row.newCostCents, isNew: row.isNew,
    ...(row.brand ? { brand: row.brand } : {}),
    ...(row.packageQuantity !== undefined ? { packageQuantity: row.packageQuantity } : {}),
    ...(row.packageUnit ? { packageUnit: row.packageUnit } : {}),
    ...(row.totalPriceCents !== undefined ? { totalPriceCents: row.totalPriceCents } : {}),
    ...(row.supplierAlias ? { supplierAlias: row.supplierAlias } : {}),
  }));
}
