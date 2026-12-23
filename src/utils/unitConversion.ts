import type { MeasurementUnit, MeasurementUnitInput, UnitConversion, UnitConversionInput } from '@/src/types/catalog';

/** Unidades padrão carregadas mediante ação explícita ou usadas como fallback. */
export const DEFAULT_MEASUREMENT_UNITS: MeasurementUnitInput[] = [
  { code: 'un', name: 'Unidade', active: true },
  { code: 'g', name: 'Grama', active: true },
  { code: 'kg', name: 'Quilo', active: true },
  { code: 'ml', name: 'Mililitro', active: true },
  { code: 'l', name: 'Litro', active: true },
];

/** Conversões padrão carregadas junto com as unidades básicas. */
export const DEFAULT_UNIT_CONVERSIONS: UnitConversionInput[] = [
  { fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true },
  { fromUnit: 'l', toUnit: 'ml', factor: 1000, active: true },
];

/** Opção simplificada para selects de unidade de medida. */
export interface UnitOption {
  code: string;
  name: string;
}

/** Mescla unidades padrão e cadastradas (ativas) sem duplicar siglas. */
export function getAvailableUnitOptions(units: MeasurementUnit[] = []): UnitOption[] {
  const map = new Map<string, string>();
  for (const def of DEFAULT_MEASUREMENT_UNITS) map.set(def.code, def.name);
  for (const unit of units) {
    if (!unit.active) continue;
    map.set(unit.code.toLowerCase(), unit.name);
  }
  return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
}

/** Formata o rótulo amigável de uma unidade (ex.: "Quilo (kg)"). */
export function formatUnitLabel(code: string, units: MeasurementUnit[] = []): string {
  const normalized = code.trim().toLowerCase();
  const custom = units.find((u) => u.code.toLowerCase() === normalized);
  if (custom) return `${custom.name} (${custom.code})`;
  const def = DEFAULT_MEASUREMENT_UNITS.find((u) => u.code === normalized);
  if (def) return `${def.name} (${def.code})`;
  return code;
}

/** Formata um número de quantidade ou fator de conversão no padrão pt-BR sem zeros extras. */
export function formatConversionNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(6)).toLocaleString('pt-BR', { maximumFractionDigits: 6 });
}

/** Converte texto numérico decimal positivo (ex.: "1000" ou "0,5") para number ou null. */
export function parsePositiveFactor(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || !/^\d+(\.\d{1,6})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 && value <= 1_000_000 ? value : null;
}

/**
 * Converte uma quantidade entre duas unidades usando regras diretas, inversas ou encadeadas.
 * Retorna null quando não existe caminho de conversão ativo entre as siglas.
 */
export function convertQuantity(
  quantity: number,
  fromUnit: string,
  toUnit: string,
  conversions: UnitConversion[],
): number | null {
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  const start = fromUnit.trim().toLowerCase();
  const target = toUnit.trim().toLowerCase();
  if (!start || !target) return null;
  if (start === target) return quantity;

  const active = conversions.filter((c) => c.active && c.factor > 0);
  const graph = new Map<string, Array<{ next: string; mult: number }>>();
  const addEdge = (a: string, b: string, mult: number) => {
    graph.set(a, [...(graph.get(a) ?? []), { next: b, mult }]);
  };
  for (const conv of active) {
    const from = conv.fromUnit.trim().toLowerCase();
    const to = conv.toUnit.trim().toLowerCase();
    addEdge(from, to, conv.factor);
    addEdge(to, from, 1 / conv.factor);
  }
  const visited = new Set<string>([start]);
  const queue: Array<{ unit: string; value: number }> = [{ unit: start, value: quantity }];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of graph.get(current.unit) ?? []) {
      if (visited.has(edge.next)) continue;
      const nextValue = current.value * edge.mult;
      if (edge.next === target) return nextValue;
      visited.add(edge.next);
      queue.push({ unit: edge.next, value: nextValue });
    }
  }
  return null;
}
