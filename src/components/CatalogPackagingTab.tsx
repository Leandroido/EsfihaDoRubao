import { useMemo, useState } from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { Ingredient, ProductCategory } from '@/src/types/catalog';
import type { PackagingRule } from '@/src/types/packaging';
import { formatCents } from '@/src/utils/currency';
import { PACKAGING_CATEGORY_LABELS } from './PackagingRuleFormModal';
import { PackagingSimulatorCard } from './PackagingSimulatorCard';

interface CatalogPackagingTabProps {
  rules: PackagingRule[];
  ingredients: Ingredient[];
  loading: boolean;
  seeding: boolean;
  isAdmin: boolean;
  onCreate: () => void;
  onEdit: (rule: PackagingRule) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
  onSeedDefaults: () => void;
}

const DISPLAY_GROUPS: readonly ProductCategory[] = ['esfiha_salgada', 'esfiha_doce', 'combo', 'outros', 'bebida'];

/** Aba de gestão de regras dinâmicas de embalagem agrupadas por categoria com simulador rápido. */
export function CatalogPackagingTab(p: CatalogPackagingTabProps) {
  const [pendingDelete, setPendingDelete] = useState<PackagingRule | null>(null);
  const ingredientsMap = useMemo(() => new Map(p.ingredients.map((i) => [i.id, i])), [p.ingredients]);

  const groupedRules = useMemo(() => {
    return DISPLAY_GROUPS
      .map((category) => ({
        category,
        items: p.rules.filter((r) => r.category === category).sort((a, b) => a.maxUnits - b.maxUnits || a.name.localeCompare(b.name)),
      }))
      .filter((group) => group.items.length > 0);
  }, [p.rules]);

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    p.onDelete(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-bold text-[#1E1916]">Embalagens</h2>
          <p className="text-xs text-[#5C534E]">Configure as caixas por categoria e capacidade máxima para cálculo automático de custo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={p.onSeedDefaults} disabled={p.seeding} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F0EEE8] disabled:opacity-60">
            <Sparkles className="h-3.5 w-3.5 text-[#B73116]" />
            {p.seeding ? 'Carregando...' : 'Carregar padrões'}
          </button>
          <button type="button" onClick={p.onCreate} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B73116] px-3.5 text-xs font-semibold text-white hover:bg-[#962610]">
            <Plus className="h-4 w-4" />
            Nova embalagem
          </button>
        </div>
      </div>

      {p.loading ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">Carregando embalagens...</p>
      ) : groupedRules.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#5C534E]">
          Nenhuma embalagem cadastrada ainda. Clique em <strong>Carregar padrões</strong> ou crie uma nova regra.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {groupedRules.map((group) => {
            let prevMax = 0;
            return (
              <section key={group.category} aria-label={PACKAGING_CATEGORY_LABELS[group.category]}>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#5C534E]">
                  {PACKAGING_CATEGORY_LABELS[group.category]}
                </h3>
                <ul className="divide-y divide-[#F0EEE8] rounded-xl border border-[#E6E2DC]">
                  {group.items.map((rule) => {
                    const rangeLabel = prevMax > 0 && rule.maxUnits > prevMax
                      ? `De ${prevMax + 1} a ${rule.maxUnits} un.`
                      : `Até ${rule.maxUnits} un.`;
                    if (rule.active) prevMax = rule.maxUnits;
                    const linked = rule.ingredientId ? ingredientsMap.get(rule.ingredientId) : undefined;
                    const costCents = linked ? linked.costCents : rule.unitCostCents;
                    return (
                      <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3">
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${rule.active ? 'text-[#1E1916]' : 'text-[#78716C] line-through'}`}>
                            {rule.name}
                          </p>
                          <p className="text-xs text-[#5C534E]">
                            <span>{rangeLabel}</span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-[#1E1916] tabular-nums">{formatCents(costCents)}</span>
                            {linked && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                <span>Insumo: {linked.name}</span>
                              </>
                            )}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span>{rule.active ? 'Ativa' : 'Inativa'}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => p.onEdit(rule)} className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">
                            <Pencil className="h-3.5 w-3.5" />
                            Editar
                          </button>
                          <button type="button" onClick={() => p.onToggleActive(rule.id, !rule.active)} className="min-h-[38px] rounded-xl border border-[#E6E2DC] px-3 text-xs font-semibold text-[#5C534E] hover:bg-[#F5F5F4]">
                            {rule.active ? 'Desativar' : 'Ativar'}
                          </button>
                          {p.isAdmin && (
                            <button type="button" aria-label={`Excluir embalagem ${rule.name}`} title={`Excluir embalagem ${rule.name}`} onClick={() => setPendingDelete(rule)} className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E6E2DC] px-3 text-[#962610] hover:bg-[#FDF2EE]">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <PackagingSimulatorCard rules={p.rules} ingredientsMap={ingredientsMap} />

      {pendingDelete && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={`Excluir embalagem ${pendingDelete.name}`}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-[#1E1916]">Excluir {pendingDelete.name}?</h2>
            <p className="mt-1.5 text-sm text-[#5C534E]">Essa ação remove a regra de embalagem do catálogo. Pedidos já salvos não serão alterados.</p>
            <div className="mt-5 flex gap-2.5">
              <button type="button" onClick={() => setPendingDelete(null)} className="min-h-[44px] flex-1 rounded-xl border border-[#E6E2DC] text-sm font-semibold text-[#1E1916] hover:bg-[#F5F5F4]">Cancelar</button>
              <button type="button" onClick={handleConfirmDelete} className="min-h-[44px] flex-1 rounded-xl bg-[#B73116] text-sm font-semibold text-white hover:bg-[#962610]">Excluir embalagem</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
