import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { Ingredient, IngredientInput, MeasurementUnit, Product, ProductCategory, ProductComponent, ProductIngredient, ProductInput } from '@/src/types/catalog';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { calculateCompositeCostCents, calculateProductCostCents } from '@/src/utils/ingredientMath';
import { PRODUCT_CATEGORY_LABELS } from '@/src/utils/orderFormat';
import { getCategoryCodeRangeLabel, suggestNextProductCode } from '@/src/utils/productCode';
import { ProductComponentsPicker } from './ProductComponentsPicker';
import { ProductIngredientsPicker } from './ProductIngredientsPicker';

interface ProductFormModalProps {
  open: boolean; editingProduct: Product | null; products: Product[]; ingredients: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  onSave: (input: ProductInput, editingId?: string) => Promise<string | null>;
  onCreateIngredient: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
  onClose: () => void;
}

const CATEGORIES: ProductCategory[] = ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

/** Modal de criação ou edição de produto simples (ingredientes) ou composto (outros produtos). */
export function ProductFormModal({ open, editingProduct, products, ingredients, measurementUnits = [], onSave, onCreateIngredient, onClose }: ProductFormModalProps) {
  const nameRef = useAutoFocus<HTMLInputElement>(open);
  const initialCategory: ProductCategory = editingProduct?.category ?? 'esfiha_salgada';
  const [code, setCode] = useState(editingProduct ? editingProduct.code ?? '' : suggestNextProductCode(products, initialCategory));
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [name, setName] = useState(editingProduct?.name ?? '');
  const [isComposite, setIsComposite] = useState(Boolean(editingProduct?.isComposite));
  const [category, setCategory] = useState<ProductCategory>(initialCategory);
  const [priceText, setPriceText] = useState(editingProduct ? formatCentsToInput(editingProduct.priceCents) : '');
  const [prepWeightText, setPrepWeightText] = useState(editingProduct?.prepWeight !== undefined ? String(editingProduct.prepWeight) : '');
  const [selectedIngredients, setSelectedIngredients] = useState<ProductIngredient[]>(editingProduct?.ingredients ?? []);
  const [selectedComponents, setSelectedComponents] = useState<ProductComponent[]>(editingProduct?.components ?? []);
  const [active, setActive] = useState(editingProduct?.active ?? true);
  const [unavailable, setUnavailable] = useState(editingProduct?.unavailable ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const totalCostCents = isComposite ? calculateCompositeCostCents(selectedComponents) : calculateProductCostCents(selectedIngredients);
  const hasCostInfo = isComposite ? selectedComponents.length > 0 && totalCostCents > 0 : selectedIngredients.length > 0;
  const parsedPriceCents = parseReaisToCents(priceText) ?? 0;
  const marginCents = parsedPriceCents > 0 ? parsedPriceCents - totalCostCents : 0;

  const handleCategoryChange = (nextCategory: ProductCategory) => {
    setCategory(nextCategory);
    setCode(editingProduct && nextCategory === editingProduct.category
      ? (editingProduct.code ?? suggestNextProductCode(products, nextCategory, [], editingProduct.id))
      : suggestNextProductCode(products, nextCategory, [], editingProduct?.id));
    setCodeManuallyEdited(false);
  };

  const handleToggleType = (composite: boolean) => {
    setIsComposite(composite);
    if (composite && !editingProduct && category === 'esfiha_salgada') {
      setCategory('combo');
      if (!codeManuallyEdited) setCode(suggestNextProductCode(products, 'combo'));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const priceCents = parseReaisToCents(priceText);
    if (priceCents === null) { setError('Informe um preço válido (ex.: 6,50).'); return; }
    const trimmedWeight = prepWeightText.trim().replace(',', '.');
    const parsedWeight = trimmedWeight ? Number(trimmedWeight) : undefined;
    if (parsedWeight !== undefined && (!Number.isFinite(parsedWeight) || parsedWeight < 0 || parsedWeight > 100)) {
      setError('Peso no preparo deve estar entre 0 e 100.'); return;
    }
    setSaving(true);
    const result = await onSave({
      code, name, category, priceCents, costCents: totalCostCents, isComposite,
      ...(parsedWeight !== undefined ? { prepWeight: parsedWeight } : {}),
      ingredients: isComposite ? [] : selectedIngredients,
      components: isComposite ? selectedComponents : [],
      active, unavailable,
    }, editingProduct?.id);
    setSaving(false);
    if (result) { setError(result); return; }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingProduct ? 'Editar produto' : 'Novo produto'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAE8E1] p-1">
            <button type="button" onClick={() => handleToggleType(false)} className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${!isComposite ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E]'}`}>Produto simples</button>
            <button type="button" onClick={() => handleToggleType(true)} className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${isComposite ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E]'}`}>Produto composto</button>
          </div>
          <div className="grid grid-cols-[120px_1fr] gap-2.5 sm:grid-cols-[136px_1fr]">
            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label htmlFor="prod-code" className="text-xs font-semibold text-[#5C534E]">Código</label>
                <span className="font-mono text-[10px] text-[#78716C] tabular-nums">{getCategoryCodeRangeLabel(category)}</span>
              </div>
              <input id="prod-code" type="text" maxLength={20} value={code} onChange={(e) => { setCode(e.target.value); setCodeManuallyEdited(true); }} placeholder="Ex.: 001" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm uppercase focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
            <div>
              <label htmlFor="prod-name" className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome do produto</label>
              <input id="prod-name" ref={nameRef} autoFocus type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={isComposite ? 'Ex.: Combo 10 Esfihas + Refri' : 'Ex.: Esfiha de Carne'} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-category" className="mb-1 block text-xs font-semibold text-[#5C534E]">Categoria</label>
              <select id="prod-category" value={category} onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                {CATEGORIES.map((cat) => <option key={cat} value={cat}>{PRODUCT_CATEGORY_LABELS[cat]}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Preço de venda (R$)</label>
              <input type="text" required inputMode="decimal" value={priceText} onChange={(e) => setPriceText(e.target.value)} placeholder="6,50" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
          </div>
          <div>
            <label htmlFor="prod-prep-weight" className="mb-1 block text-xs font-semibold text-[#5C534E]">Peso no preparo <span className="font-normal text-[#78716C]">(opcional)</span></label>
            <input id="prod-prep-weight" type="number" min={0} max={100} step="any" value={prepWeightText} onChange={(e) => setPrepWeightText(e.target.value)} placeholder="Padrão automático: 0 bebida, 1 comida" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
          </div>
          {isComposite ? (
            <ProductComponentsPicker availableProducts={products} excludeProductId={editingProduct?.id} selected={selectedComponents} onChange={setSelectedComponents} onApplySuggestedPrice={(cents) => setPriceText(formatCentsToInput(cents))} />
          ) : (
            <ProductIngredientsPicker availableIngredients={ingredients} measurementUnits={measurementUnits} selected={selectedIngredients} onChange={setSelectedIngredients} onCreateIngredient={onCreateIngredient} />
          )}
          {hasCostInfo && parsedPriceCents > 0 && (
            <p className="text-right font-mono text-xs text-[#5C534E] tabular-nums">Margem bruta: <strong className={marginCents >= 0 ? 'text-emerald-700' : 'text-[#B73116]'}>{formatCents(marginCents)}</strong></p>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />Produto ativo no cardápio</label>
            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]"><input type="checkbox" checked={unavailable} onChange={(e) => setUnavailable(e.target.checked)} className="h-4 w-4 accent-amber-600" />Indisponível no momento</label>
          </div>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>
        <div className="mt-5 flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">{saving ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
}
