import type { PurchaseNoteInput } from '@/src/types/catalog';
import { VALIDATION_LIMITS } from './validation';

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
      item.newCostCents > VALIDATION_LIMITS.maxPriceCents,
  );
  if (invalidItem) {
    return 'Informe um preço unitário válido para todos os itens da nota.';
  }
  return null;
}
