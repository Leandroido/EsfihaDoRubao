import { useState } from 'react';
import type { MeasurementUnit, MeasurementUnitInput, UnitConversion, UnitConversionInput } from '@/src/types/catalog';
import { CatalogUnitsTab } from './CatalogUnitsTab';
import { MeasurementUnitFormModal } from './MeasurementUnitFormModal';
import { UnitConversionFormModal } from './UnitConversionFormModal';

interface CatalogUnitsSectionProps {
  units: MeasurementUnit[];
  conversions: UnitConversion[];
  isAdmin: boolean;
  seeding: boolean;
  error: string | null;
  onSaveUnit: (input: MeasurementUnitInput, editingId?: string) => Promise<string | null>;
  onToggleUnitActive: (id: string, active: boolean) => void;
  onDeleteUnit: (id: string) => void;
  onSaveConversion: (input: UnitConversionInput, editingId?: string) => Promise<string | null>;
  onToggleConversionActive: (id: string, active: boolean) => void;
  onDeleteConversion: (id: string) => void;
  onSeedDefaults: () => void;
}

/** Agrupa a aba de unidades e conversões com seus modais de criação e edição. */
export function CatalogUnitsSection(props: CatalogUnitsSectionProps) {
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<MeasurementUnit | null>(null);
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [editingConversion, setEditingConversion] = useState<UnitConversion | null>(null);

  return (
    <>
      <CatalogUnitsTab
        units={props.units}
        conversions={props.conversions}
        isAdmin={props.isAdmin}
        seeding={props.seeding}
        error={props.error}
        onCreateUnit={() => { setEditingUnit(null); setUnitModalOpen(true); }}
        onEditUnit={(unit) => { setEditingUnit(unit); setUnitModalOpen(true); }}
        onToggleUnitActive={props.onToggleUnitActive}
        onDeleteUnit={props.onDeleteUnit}
        onCreateConversion={() => { setEditingConversion(null); setConversionModalOpen(true); }}
        onEditConversion={(conv) => { setEditingConversion(conv); setConversionModalOpen(true); }}
        onToggleConversionActive={props.onToggleConversionActive}
        onDeleteConversion={props.onDeleteConversion}
        onSeedDefaults={props.onSeedDefaults}
      />

      <MeasurementUnitFormModal
        key={editingUnit?.id ?? (unitModalOpen ? 'new-unit' : 'closed-unit')}
        open={unitModalOpen}
        editingUnit={editingUnit}
        onSave={props.onSaveUnit}
        onClose={() => setUnitModalOpen(false)}
      />

      <UnitConversionFormModal
        key={editingConversion?.id ?? (conversionModalOpen ? 'new-conv' : 'closed-conv')}
        open={conversionModalOpen}
        editingConversion={editingConversion}
        units={props.units}
        onSave={props.onSaveConversion}
        onClose={() => setConversionModalOpen(false)}
      />
    </>
  );
}
