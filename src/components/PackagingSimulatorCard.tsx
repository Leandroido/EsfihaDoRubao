import { useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import type { Ingredient, ProductCategory } from '@/src/types/catalog';
import type { PackagingOrderItem, PackagingRule } from '@/src/types/packaging';
import { formatCents } from '@/src/utils/currency';
import { calculateOrderPackaging } from '@/src/utils/packagingMath';
import { PACKAGING_CATEGORY_LABELS } from './PackagingRuleFormModal';

interface PackagingSimulatorCardProps {
  rules: PackagingRule[];
  ingredientsMap: ReadonlyMap<string, Ingredient>;
}

const SIM_CATEGORIES: readonly ProductCategory[] = ['esfiha_salgada', 'esfiha_doce', 'bebida', 'combo', 'outros'];

/** Simulador rápido para testar quais embalagens serão selecionadas por quantidade e categoria. */
export function PackagingSimulatorCard({ rules, ingredientsMap }: PackagingSimulatorCardProps) {
  const [quantities, setQuantities] = useState<Record<ProductCategory, string>>({
    esfiha_salgada: '0',
    esfiha_doce: '0',
    bebida: '0',
    combo: '0',
    outros: '0',
  });

  const simulation = useMemo(() => {
    const items: PackagingOrderItem[] = [];
    for (const cat of SIM_CATEGORIES) {
      const qty = Math.max(0, Math.trunc(Number(quantities[cat] || '0')));
      if (Number.isFinite(qty) && qty > 0) {
        items.push({ productId: `sim-${cat}`, category: cat, quantity: qty });
      }
    }
    return {
      hasUnits: items.length > 0,
      result: calculateOrderPackaging(items, rules, ingredientsMap),
    };
  }, [quantities, rules, ingredientsMap]);

  return (
    <section aria-label="Simulador rápido de embalagens" className="mt-4 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Package className="h-4 w-4 text-[#B73116]" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#1E1916]">Simulador rápido</h3>
        </div>
        <span className="font-mono text-sm font-bold text-[#B73116] tabular-nums">
          Total: {formatCents(simulation.result.totalPackagingCostCents)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {SIM_CATEGORIES.map((cat) => (
          <label key={cat} className="block">
            <span className="mb-1 block text-[11px] font-semibold text-[#5C534E]">{PACKAGING_CATEGORY_LABELS[cat]}</span>
            <input
              type="number" min={0} max={999} step={1} inputMode="numeric"
              aria-label={`Simular ${PACKAGING_CATEGORY_LABELS[cat]}`}
              value={quantities[cat]}
              onChange={(e) => setQuantities((prev) => ({ ...prev, [cat]: e.target.value }))}
              className="min-h-[38px] w-full rounded-lg border border-[#E6E2DC] bg-white px-2.5 font-mono text-xs text-[#1E1916] focus:border-[#B73116] focus:outline-none"
            />
          </label>
        ))}
      </div>

      {!simulation.hasUnits ? (
        <p className="mt-2.5 text-xs text-[#5C534E]">Informe quantidades acima para visualizar as embalagens selecionadas.</p>
      ) : simulation.result.breakdown.length === 0 ? (
        <p className="mt-2.5 text-xs text-[#5C534E]">Nenhuma embalagem ativa configurada para as categorias informadas (custo R$ 0,00).</p>
      ) : (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {simulation.result.breakdown.map((entry) => (
            <li key={entry.ruleId} className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs text-[#1E1916]">
              <strong className="font-mono">{entry.quantity}x</strong> {entry.name} ({PACKAGING_CATEGORY_LABELS[entry.category]}){' '}
              <span className="font-mono text-[#5C534E] tabular-nums">{formatCents(entry.totalCostCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
