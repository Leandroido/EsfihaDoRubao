import { useEffect, useState } from 'react';
import {
  createMeasurementUnit,
  deleteMeasurementUnit,
  seedDefaultUnitsAndConversions,
  subscribeMeasurementUnits,
  toggleMeasurementUnitActive,
  updateMeasurementUnit,
} from '@/src/services/measurementUnitService';
import {
  createUnitConversion,
  deleteUnitConversion,
  subscribeUnitConversions,
  toggleUnitConversionActive,
  updateUnitConversion,
} from '@/src/services/unitConversionService';
import type { MeasurementUnit, MeasurementUnitInput, UnitConversion, UnitConversionInput } from '@/src/types/catalog';
import { validateMeasurementUnitInput, validateUnitConversionInput } from '@/src/utils/unitMapper';

/** Gerencia unidades de medida e regras de conversão em tempo real no Firestore. */
export function useMeasurementUnits(ownerId: string | undefined) {
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [conversions, setConversions] = useState<UnitConversion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (!ownerId) {
      setUnits([]);
      setConversions([]);
      return;
    }
    const unsubUnits = subscribeMeasurementUnits(
      setUnits,
      () => setError('Erro ao carregar unidades de medida.'),
    );
    const unsubConversions = subscribeUnitConversions(
      setConversions,
      () => setError('Erro ao carregar conversões de unidades.'),
    );
    return () => {
      unsubUnits();
      unsubConversions();
    };
  }, [ownerId]);

  const saveUnit = async (input: MeasurementUnitInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validateMeasurementUnitInput(input, units, editingId);
    if (err) return err;
    try {
      if (editingId) await updateMeasurementUnit(editingId, input);
      else await createMeasurementUnit(ownerId, input);
      return null;
    } catch { return 'Erro ao salvar unidade de medida.'; }
  };

  const setUnitActive = async (id: string, active: boolean) => {
    try { await toggleMeasurementUnitActive(id, active); } catch { setError('Erro ao atualizar unidade de medida.'); }
  };

  const removeUnit = async (id: string) => {
    try { await deleteMeasurementUnit(id); } catch { setError('Erro ao excluir unidade de medida.'); }
  };

  const saveConversion = async (input: UnitConversionInput, editingId?: string): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validateUnitConversionInput(input, conversions, editingId);
    if (err) return err;
    try {
      if (editingId) await updateUnitConversion(editingId, input);
      else await createUnitConversion(ownerId, input);
      return null;
    } catch { return 'Erro ao salvar conversão de unidade.'; }
  };

  const setConversionActive = async (id: string, active: boolean) => {
    try { await toggleUnitConversionActive(id, active); } catch { setError('Erro ao atualizar conversão.'); }
  };

  const removeConversion = async (id: string) => {
    try { await deleteUnitConversion(id); } catch { setError('Erro ao excluir conversão.'); }
  };

  const seedDefaults = async () => {
    if (!ownerId || seeding) return;
    setError(null);
    setSeeding(true);
    try { await seedDefaultUnitsAndConversions(ownerId); }
    catch { setError('Erro ao carregar unidades padrão.'); }
    finally { setSeeding(false); }
  };

  return {
    units,
    conversions,
    error,
    seeding,
    saveUnit,
    setUnitActive,
    removeUnit,
    saveConversion,
    setConversionActive,
    removeConversion,
    seedDefaults,
  };
}
