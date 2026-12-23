import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { Ingredient, IngredientInput, IngredientUnit, MeasurementUnit, ProductIngredient } from '@/src/types/catalog';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { calculateCompositeIngredientUnitCostCents, parseQuantity } from '@/src/utils/ingredientMath';
import { getAvailableUnitOptions } from '@/src/utils/unitConversion';
import { IngredientComponentsPicker } from './IngredientComponentsPicker';

interface IngredientFormModalProps {
  open: boolean;
  editingIngredient: Ingredient | null;
  ingredients?: Ingredient[];
  measurementUnits?: MeasurementUnit[];
  onSave: (input: IngredientInput, editingId?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal de criação ou edição de ingrediente simples ou composto. */
export function IngredientFormModal({ open, editingIngredient, ingredients = [], measurementUnits = [], onSave, onClose }: IngredientFormModalProps) {
  const unitOptions = getAvailableUnitOptions(measurementUnits);
  const nameRef = useAutoFocus<HTMLInputElement>(open);
  const [name, setName] = useState(editingIngredient?.name ?? '');
  const [unit, setUnit] = useState<IngredientUnit>(editingIngredient?.unit ?? 'un');
  const [isComposite, setIsComposite] = useState(Boolean(editingIngredient?.isComposite));
  const [costText, setCostText] = useState(editingIngredient ? formatCentsToInput(editingIngredient.costCents) : '');
  const [yieldText, setYieldText] = useState(String(editingIngredient?.yieldQuantity ?? 1));
  const [components, setComponents] = useState<ProductIngredient[]>(editingIngredient?.components ?? []);
  const [active, setActive] = useState(editingIngredient?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const parsedYield = parseQuantity(yieldText) ?? 1;
  const computedCompositeCost = calculateCompositeIngredientUnitCostCents(components, parsedYield);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    let costCents = 0;
    let yieldQuantity = 1;
    if (isComposite) {
      const validYield = parseQuantity(yieldText);
      if (validYield === null) { setError('Informe um rendimento válido maior que zero.'); return; }
      yieldQuantity = validYield;
      costCents = calculateCompositeIngredientUnitCostCents(components, yieldQuantity);
    } else {
      const parsed = parseReaisToCents(costText);
      if (parsed === null) { setError('Informe um preço de custo válido (ex.: 1,20).'); return; }
      costCents = parsed;
    }

    setSaving(true);
    const payload: IngredientInput = { name, unit, costCents, isComposite, yieldQuantity, components: isComposite ? components : [], active };
    const result = await onSave(payload, editingIngredient?.id);
    setSaving(false);
    if (result) { setError(result); return; }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingIngredient ? 'Editar ingrediente' : 'Novo ingrediente'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F5F5F4] p-1">
            <button type="button" onClick={() => setIsComposite(false)} className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${!isComposite ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E]'}`}>
              Ingrediente simples
            </button>
            <button type="button" onClick={() => setIsComposite(true)} className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${isComposite ? 'bg-white text-[#1E1916] shadow-sm' : 'text-[#5C534E]'}`}>
              Ingrediente composto
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome do ingrediente</label>
            <input ref={nameRef} autoFocus type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={isComposite ? 'Ex.: Massa de esfiha, Recheio de carne' : 'Ex.: Carne moída, Queijo mussarela'} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Unidade</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value as IngredientUnit)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                {unitOptions.map((u) => <option key={u.code} value={u.code}>{u.name} ({u.code})</option>)}
              </select>
            </div>
            {isComposite ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Rendimento ({unit})</label>
                <input type="text" required inputMode="decimal" value={yieldText} onChange={(e) => setYieldText(e.target.value)} placeholder="Ex.: 20" aria-label="Rendimento do ingrediente composto" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5C534E]">Preço de custo (R$)</label>
                <input type="text" required inputMode="decimal" value={costText} onChange={(e) => setCostText(e.target.value)} placeholder="0,50" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
              </div>
            )}
          </div>

          {isComposite && (
            <>
              <IngredientComponentsPicker availableIngredients={ingredients} excludeIngredientId={editingIngredient?.id} selected={components} yieldQuantity={parsedYield} unit={unit} onChange={setComponents} />
              <p className="rounded-xl bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C534E]">
                Custo unitário calculado: <strong className="font-mono text-[#1E1916]">{formatCents(computedCompositeCost)}/{unit}</strong>
              </p>
            </>
          )}

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Ingrediente ativo
          </label>
          {error && <p role="alert" className="rounded-xl bg-[#FDF2EE] px-3 py-2 text-xs font-medium text-[#962610]">{error}</p>}
        </div>

        <div className="mt-5 flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
          <button type="button" onClick={onClose} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
          <button type="submit" disabled={saving} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610] disabled:opacity-60">
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  );
}
