import { useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAutoFocus } from '@/src/hooks/useAutoFocus';
import type { Ingredient, ProductCategory } from '@/src/types/catalog';
import type { PackagingRule, PackagingRuleInput } from '@/src/types/packaging';
import { formatCents, formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';

/** Rótulos em português exibidos na gestão e simulação de embalagens. */
export const PACKAGING_CATEGORY_LABELS: Record<ProductCategory, string> = {
  esfiha_salgada: 'Esfirra Salgada',
  esfiha_doce: 'Esfirra Doce',
  bebida: 'Bebida',
  combo: 'Combo',
  outros: 'Outros',
};

const CATEGORY_ORDER: readonly ProductCategory[] = ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

interface PackagingRuleFormModalProps {
  open: boolean;
  editingRule: PackagingRule | null;
  ingredients: Ingredient[];
  onSave: (input: PackagingRuleInput, editingId?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Modal de criação ou edição de regra dinâmica de embalagem por categoria. */
export function PackagingRuleFormModal({ open, editingRule, ingredients, onSave, onClose }: PackagingRuleFormModalProps) {
  const nameRef = useAutoFocus<HTMLInputElement>(open);
  const [category, setCategory] = useState<ProductCategory>(editingRule?.category ?? 'esfiha_salgada');
  const [name, setName] = useState(editingRule?.name ?? '');
  const [maxUnitsText, setMaxUnitsText] = useState(editingRule ? String(editingRule.maxUnits) : '');
  const [ingredientId, setIngredientId] = useState<string>(editingRule?.ingredientId ?? '');
  const [costText, setCostText] = useState(
    editingRule && editingRule.unitCostCents > 0 ? formatCentsToInput(editingRule.unitCostCents) : '',
  );
  const [active, setActive] = useState(editingRule?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ingredientOptions = useMemo(
    () => ingredients
      .filter((i) => i.active || i.id === editingRule?.ingredientId)
      .sort((a, b) => a.name.localeCompare(b.name)),
    [ingredients, editingRule?.ingredientId],
  );
  const linkedIngredient = useMemo(
    () => (ingredientId ? ingredients.find((i) => i.id === ingredientId) ?? null : null),
    [ingredientId, ingredients],
  );

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const maxUnits = Number(maxUnitsText.trim());
    if (!Number.isInteger(maxUnits) || maxUnits < 1 || maxUnits > 10_000) {
      setError('Informe uma capacidade máxima inteira entre 1 e 10.000 unidades.');
      return;
    }
    const unitCostCents = linkedIngredient
      ? Math.max(0, Math.trunc(linkedIngredient.costCents))
      : (costText.trim() ? parseReaisToCents(costText.trim()) : 0);
    if (unitCostCents === null) {
      setError('Informe um custo unitário válido (ex.: 1,25) ou vincule a um insumo.');
      return;
    }
    setSaving(true);
    setError(null);
    const result = await onSave(
      { category, name, maxUnits, unitCostCents, ingredientId: linkedIngredient ? linkedIngredient.id : null, active },
      editingRule?.id,
    );
    setSaving(false);
    if (result) { setError(result); return; }
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editingRule ? 'Editar embalagem' : 'Nova embalagem'}>
      <form onSubmit={(e) => void handleSubmit(e)} className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#1E1916]">{editingRule ? 'Editar embalagem' : 'Nova embalagem'}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C534E] hover:bg-[#F5F5F4]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pkg-category" className="mb-1 block text-xs font-semibold text-[#5C534E]">Categoria</label>
              <select id="pkg-category" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
                {CATEGORY_ORDER.map((cat) => <option key={cat} value={cat}>{PACKAGING_CATEGORY_LABELS[cat]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pkg-max-units" className="mb-1 block text-xs font-semibold text-[#5C534E]">Capacidade máx. (un.)</label>
              <input id="pkg-max-units" type="number" min={1} max={10000} step={1} required value={maxUnitsText} onChange={(e) => setMaxUnitsText(e.target.value)} placeholder="Ex.: 8" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
          </div>

          <div>
            <label htmlFor="pkg-name" className="mb-1 block text-xs font-semibold text-[#5C534E]">Nome da embalagem</label>
            <input id="pkg-name" ref={nameRef} autoFocus type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Caixa M" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:ring-2 focus:ring-[#B73116]/30 focus:outline-none" />
          </div>

          <div>
            <label htmlFor="pkg-ingredient" className="mb-1 block text-xs font-semibold text-[#5C534E]">Vincular a insumo (opcional)</label>
            <select id="pkg-ingredient" value={ingredientId} onChange={(e) => setIngredientId(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-sm focus:border-[#B73116] focus:bg-white focus:outline-none">
              <option value="">Sem vínculo (custo manual)</option>
              {ingredientOptions.map((ing) => (
                <option key={ing.id} value={ing.id}>{ing.name} ({formatCents(ing.costCents)}/{ing.unit})</option>
              ))}
            </select>
          </div>

          {linkedIngredient ? (
            <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 py-2.5 text-xs text-[#5C534E]">
              Custo sincronizado com <strong className="text-[#1E1916]">{linkedIngredient.name}</strong>:{' '}
              <span className="font-mono font-bold text-[#1E1916] tabular-nums">{formatCents(linkedIngredient.costCents)}</span>
            </div>
          ) : (
            <div>
              <label htmlFor="pkg-cost" className="mb-1 block text-xs font-semibold text-[#5C534E]">Custo unitário (R$)</label>
              <input id="pkg-cost" type="text" inputMode="decimal" value={costText} onChange={(e) => setCostText(e.target.value)} placeholder="0,00" className="min-h-[44px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 font-mono text-sm focus:border-[#B73116] focus:bg-white focus:outline-none" />
            </div>
          )}

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[#44403C]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#B73116]" />
            Regra ativa para cálculo automático
          </label>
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
