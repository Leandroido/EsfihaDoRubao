import type { MeasurementUnit, MeasurementUnitInput, UnitConversion, UnitConversionInput } from '@/src/types/catalog';
import { sanitizeText } from './validation';

const UNIT_CODE_REGEX = /^[a-zA-Z0-9_-]{1,12}$/;

/** Sanitiza código de unidade para minúsculas sem espaços. */
function normalizeUnitCode(code: string): string {
  return code.trim().toLowerCase().slice(0, 12);
}

/** Monta o payload sanitizado de unidade de medida para o Firestore. */
export function buildMeasurementUnitPayload(input: MeasurementUnitInput) {
  return { code: normalizeUnitCode(input.code), name: sanitizeText(input.name, 40), active: input.active };
}

/** Monta o payload sanitizado de regra de conversão para o Firestore. */
export function buildUnitConversionPayload(input: UnitConversionInput) {
  return { fromUnit: normalizeUnitCode(input.fromUnit), toUnit: normalizeUnitCode(input.toUnit), factor: Number(input.factor), active: input.active };
}

/** Converte documento bruto do Firestore em objeto MeasurementUnit tipado. */
export function mapFirestoreDocToMeasurementUnit(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): MeasurementUnit {
  return {
    id,
    code: normalizeUnitCode(String(data.code ?? '')),
    name: String(data.name ?? ''),
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Converte documento bruto do Firestore em objeto UnitConversion tipado. */
export function mapFirestoreDocToUnitConversion(
  id: string,
  data: Record<string, unknown>,
  toIso: (value: unknown) => string,
): UnitConversion {
  return {
    id,
    fromUnit: normalizeUnitCode(String(data.fromUnit ?? '')),
    toUnit: normalizeUnitCode(String(data.toUnit ?? '')),
    factor: Number(data.factor ?? 0),
    active: Boolean(data.active),
    ownerId: String(data.ownerId ?? ''),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Valida os dados de cadastro/edição de unidade de medida e impede siglas duplicadas. */
export function validateMeasurementUnitInput(
  input: MeasurementUnitInput,
  existing: MeasurementUnit[],
  editingId?: string,
): string | null {
  const code = normalizeUnitCode(input.code);
  const name = input.name.trim();
  if (!UNIT_CODE_REGEX.test(code)) return 'Informe uma sigla válida (1 a 12 letras ou números, sem espaços).';
  if (name.length < 1 || name.length > 40) return 'Informe o nome da unidade (até 40 caracteres).';
  const duplicate = existing.find((u) => u.id !== editingId && u.code.toLowerCase() === code);
  if (duplicate) return `Já existe uma unidade cadastrada com a sigla "${code}".`;
  return null;
}

/** Valida uma regra de conversão e impede duplicidade ou conversão para a mesma unidade. */
export function validateUnitConversionInput(
  input: UnitConversionInput,
  existing: UnitConversion[],
  editingId?: string,
): string | null {
  const fromUnit = normalizeUnitCode(input.fromUnit);
  const toUnit = normalizeUnitCode(input.toUnit);
  if (!UNIT_CODE_REGEX.test(fromUnit) || !UNIT_CODE_REGEX.test(toUnit)) return 'Selecione unidades de origem e destino válidas.';
  if (fromUnit === toUnit) return 'A unidade de destino deve ser diferente da unidade de origem.';
  if (!Number.isFinite(input.factor) || input.factor <= 0 || input.factor > 1_000_000) {
    return 'Informe um fator de conversão válido maior que zero.';
  }
  const duplicate = existing.find(
    (c) =>
      c.id !== editingId &&
      ((c.fromUnit.toLowerCase() === fromUnit && c.toUnit.toLowerCase() === toUnit) ||
        (c.fromUnit.toLowerCase() === toUnit && c.toUnit.toLowerCase() === fromUnit)),
  );
  if (duplicate) return `Já existe uma conversão cadastrada entre "${fromUnit}" e "${toUnit}".`;
  return null;
}
