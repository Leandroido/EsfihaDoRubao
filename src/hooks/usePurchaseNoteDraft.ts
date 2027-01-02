import { useMemo, useState, type FormEvent } from 'react';
import type { DraftNoteRow } from '@/src/components/PurchaseNoteItemsList';
import type { Ingredient, PurchaseNote, PurchaseNoteInput, UnitConversion } from '@/src/types/catalog';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { getLocalDateIso } from '@/src/utils/date';
import { parseNfeXml } from '@/src/utils/nfeXmlParser';
import { buildDraftRowsFromNfe, mapDraftRowsToItems, relinkXmlDraftRow } from '@/src/utils/purchaseNoteDraftMappers';
import { collectBrandSuggestions, mergeWithDefaultConversions, type SelectedNoteIngredient } from '@/src/utils/purchaseNoteFormHelpers';
import { calculateNormalizedUnitCostCents } from '@/src/utils/purchaseNoteValidation';
import { parseReceiptText } from '@/src/utils/receiptTextParser';
import { parsePositiveFactor } from '@/src/utils/unitConversion';

interface UsePurchaseNoteDraftParams {
  ingredients: Ingredient[];
  conversions: UnitConversion[];
  existingNotes: PurchaseNote[];
  onSave: (input: PurchaseNoteInput) => Promise<string | null>;
}

/** Gerencia estado, cálculo de embalagem, revisão e importação de XML NF-e na nota de compra. */
export function usePurchaseNoteDraft({ ingredients, conversions, existingNotes, onSave }: UsePurchaseNoteDraftParams) {
  const [noteDate, setNoteDate] = useState(() => getLocalDateIso());
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [selected, setSelected] = useState<SelectedNoteIngredient | null>(null);
  const [brand, setBrand] = useState('');
  const [quantityText, setQuantityText] = useState('1');
  const [packageUnit, setPackageUnit] = useState('kg');
  const [totalPriceText, setTotalPriceText] = useState('');
  const [rows, setRows] = useState<DraftNoteRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const excludedIds = useMemo(() => new Set(rows.filter((r) => !r.isNew && r.ingredientId).map((r) => r.ingredientId)), [rows]);
  const effectiveConversions = useMemo(() => mergeWithDefaultConversions(conversions), [conversions]);
  const brandSuggestions = useMemo(
    () => (selected ? collectBrandSuggestions(selected.ingredientId, selected.lastBrand, existingNotes) : []),
    [selected, existingNotes],
  );

  const handleSelectIngredient = (item: SelectedNoteIngredient | null) => {
    setError(null); setSuccessMessage(null); setSelected(item);
    setBrand(''); setQuantityText('1'); setPackageUnit(item ? item.unit : 'kg'); setTotalPriceText('');
  };

  const handleAddLine = () => {
    setError(null); setSuccessMessage(null);
    if (!selected) { setError('Selecione um ingrediente para incluir na nota.'); return; }
    const pkgQty = parsePositiveFactor(quantityText);
    if (pkgQty === null) { setError('Informe uma quantidade válida para a embalagem.'); return; }
    const totalPriceCents = parseReaisToCents(totalPriceText);
    if (totalPriceCents === null) { setError('Informe o preço total pago na nota.'); return; }
    const newCostCents = calculateNormalizedUnitCostCents({
      totalPriceCents, packageQuantity: pkgQty, packageUnit, baseUnit: selected.unit, conversions: effectiveConversions,
    });
    if (newCostCents === null) { setError(`Sem conversão ativa de ${packageUnit} para ${selected.unit}.`); return; }
    const cleanBrand = brand.trim().slice(0, 60);
    const localKey = selected.isNew ? `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : selected.ingredientId;
    setRows((prev) => [...prev, {
      localKey, ingredientId: selected.ingredientId, ingredientName: selected.ingredientName, unit: selected.unit,
      previousCostCents: selected.previousCostCents, newCostCents, isNew: selected.isNew,
      ...(cleanBrand ? { brand: cleanBrand } : {}), packageQuantity: pkgQty, packageUnit, totalPriceCents, priceText: formatCentsToInput(newCostCents),
    }]);
    handleSelectIngredient(null);
  };

  const handleImportXml = async (file: File | null) => {
    if (!file) return;
    setError(null); setSuccessMessage(null);
    const text = typeof file.text === 'function' ? await file.text() : await new Response(file).text();
    const parsed = parseNfeXml(text, ingredients);
    if (!parsed.ok) { setError(parsed.error); return; }
    setNoteDate(parsed.noteDate);
    if (parsed.supplier) setSupplier(parsed.supplier);
    setRows(buildDraftRowsFromNfe(parsed.items, effectiveConversions));
    setSuccessMessage(`XML importado: ${parsed.items.length} ${parsed.items.length === 1 ? 'item' : 'itens'} carregado(s) para revisão.`);
  };

  const handleImportReceiptText = (text: string): string | null => {
    const parsed = parseReceiptText(text, ingredients);
    if (!parsed.ok) return parsed.error;
    setError(null);
    if (parsed.noteDate) setNoteDate(parsed.noteDate);
    if (parsed.supplier) setSupplier(parsed.supplier);
    setRows(buildDraftRowsFromNfe(parsed.items, effectiveConversions));
    setSuccessMessage(`Cupom importado: ${parsed.items.length} ${parsed.items.length === 1 ? 'item' : 'itens'} carregado(s) para revisão.`);
    return null;
  };

  const handleRelinkXmlRow = (localKey: string, targetIngredientId: string) => {
    const target = ingredients.find((i) => i.id === targetIngredientId);
    setRows((prev) => prev.map((row) => (row.localKey === localKey ? relinkXmlDraftRow(row, target, effectiveConversions) : row)));
  };

  const handleRowPriceChange = (localKey: string, text: string) => {
    const parsed = parseReaisToCents(text);
    setRows((prev) => prev.map((row) => (row.localKey === localKey ? { ...row, priceText: text, newCostCents: parsed ?? row.newCostCents } : row)));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null); setSuccessMessage(null);
    const invalidRow = rows.find((row) => parseReaisToCents(row.priceText) === null);
    if (invalidRow) { setError(`Preço inválido em "${invalidRow.ingredientName}".`); return; }
    setSaving(true);
    const err = await onSave({ noteDate, supplier, notes, items: mapDraftRowsToItems(rows) });
    setSaving(false);
    if (err) { setError(err); return; }
    setRows([]); setSupplier(''); setNotes('');
    setSuccessMessage('Nota de compra lançada e preços atualizados!');
  };

  return {
    noteDate, setNoteDate, supplier, setSupplier, notes, setNotes, selected, brand, setBrand,
    quantityText, setQuantityText, packageUnit, setPackageUnit, totalPriceText, setTotalPriceText,
    rows, setRows, error, successMessage, saving, excludedIds, brandSuggestions,
    handleSelectIngredient, handleAddLine, handleImportXml, handleImportReceiptText, handleRelinkXmlRow, handleRowPriceChange, handleSubmit,
  };
}
