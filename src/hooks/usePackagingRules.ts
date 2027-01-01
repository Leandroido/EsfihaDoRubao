import { useEffect, useState } from 'react';
import {
  createPackagingRule,
  deletePackagingRule,
  subscribePackagingRules,
  togglePackagingRuleActive,
  updatePackagingRule,
} from '@/src/services/packagingRuleService';
import type { PackagingRule, PackagingRuleInput } from '@/src/types/packaging';
import { validatePackagingRuleInput } from '@/src/utils/packagingMapper';

const DEFAULT_PACKAGING_RULES: readonly PackagingRuleInput[] = [
  { category: 'esfiha_salgada', name: 'Caixa P', maxUnits: 4, unitCostCents: 0, ingredientId: null, active: true },
  { category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 8, unitCostCents: 0, ingredientId: null, active: true },
  { category: 'esfiha_salgada', name: 'Caixa G', maxUnits: 15, unitCostCents: 0, ingredientId: null, active: true },
  { category: 'esfiha_doce', name: 'Embalagem Doce', maxUnits: 6, unitCostCents: 0, ingredientId: null, active: true },
];

/** Gerencia o cadastro em tempo real das regras dinâmicas de embalagem em `/packagingRules`. */
export function usePackagingRules(ownerId: string | undefined) {
  const [packagingRules, setPackagingRules] = useState<PackagingRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId) {
      setPackagingRules([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribePackagingRules(
      (items) => { setPackagingRules(items); setLoading(false); },
      () => { setError('Erro ao carregar regras de embalagem.'); setLoading(false); },
    );
  }, [ownerId]);

  const savePackagingRule = async (input: PackagingRuleInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const validationError = validatePackagingRuleInput(input);
    if (validationError) return validationError;
    try {
      if (editingId) await updatePackagingRule(editingId, input);
      else await createPackagingRule(input, ownerId);
      return null;
    } catch {
      return 'Erro ao salvar regra de embalagem. Tente novamente.';
    }
  };

  const setPackagingRuleActive = async (id: string, active: boolean) => {
    try { await togglePackagingRuleActive(id, active); }
    catch { setError('Erro ao atualizar status da regra de embalagem.'); }
  };

  const removePackagingRule = async (id: string) => {
    try { await deletePackagingRule(id); }
    catch { setError('Erro ao excluir regra de embalagem.'); }
  };

  const seedDefaultRules = async () => {
    if (!ownerId || seeding) return;
    setSeeding(true);
    setError(null);
    try {
      const existing = new Set(packagingRules.map((r) => `${r.category}:${r.name.trim().toLowerCase()}:${r.maxUnits}`));
      for (const preset of DEFAULT_PACKAGING_RULES) {
        const key = `${preset.category}:${preset.name.trim().toLowerCase()}:${preset.maxUnits}`;
        if (!existing.has(key)) await createPackagingRule(preset, ownerId);
      }
    } catch {
      setError('Erro ao carregar regras padrão de embalagem.');
    } finally {
      setSeeding(false);
    }
  };

  return {
    packagingRules,
    loading,
    seeding,
    error,
    savePackagingRule,
    setPackagingRuleActive,
    removePackagingRule,
    seedDefaultRules,
  };
}
