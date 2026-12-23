import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogUnitsSection } from '@/src/components/CatalogUnitsSection';
import type { MeasurementUnit, UnitConversion } from '@/src/types/catalog';

const UNITS: MeasurementUnit[] = [
  { id: 'u1', code: 'kg', name: 'Quilo', active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
  { id: 'u2', code: 'g', name: 'Grama', active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

const CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'o1', createdAt: '', updatedAt: '' },
];

describe('CatalogUnitsSection', () => {
  it('permite cadastrar unidade, conversão e simular equivalência', async () => {
    const user = userEvent.setup();
    const onSaveUnit = vi.fn(async () => null);
    const onSaveConversion = vi.fn(async () => null);

    render(
      <CatalogUnitsSection
        units={UNITS}
        conversions={CONVERSIONS}
        isAdmin
        seeding={false}
        error={null}
        onSaveUnit={onSaveUnit}
        onToggleUnitActive={vi.fn()}
        onDeleteUnit={vi.fn()}
        onSaveConversion={onSaveConversion}
        onToggleConversionActive={vi.fn()}
        onDeleteConversion={vi.fn()}
        onSeedDefaults={vi.fn()}
      />,
    );

    expect(screen.getByText('1 kg = 1.000 g')).toBeInTheDocument();
    expect(screen.getByText('= 1.000 g')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Nova unidade/i }));
    await user.type(screen.getByLabelText(/Sigla/i), 'cx');
    await user.type(screen.getByLabelText(/Nome da unidade/i), 'Caixa');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSaveUnit).toHaveBeenCalledWith({ code: 'cx', name: 'Caixa', active: true }, undefined);

    await user.click(screen.getByRole('button', { name: /Nova conversão/i }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSaveConversion).toHaveBeenCalled();
  });

  it('mostra botão Carregar padrões quando vazio', async () => {
    const user = userEvent.setup();
    const onSeedDefaults = vi.fn();

    render(
      <CatalogUnitsSection
        units={[]}
        conversions={[]}
        isAdmin={false}
        seeding={false}
        error={null}
        onSaveUnit={vi.fn(async () => null)}
        onToggleUnitActive={vi.fn()}
        onDeleteUnit={vi.fn()}
        onSaveConversion={vi.fn(async () => null)}
        onToggleConversionActive={vi.fn()}
        onDeleteConversion={vi.fn()}
        onSeedDefaults={onSeedDefaults}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Carregar padrões/i }));
    expect(onSeedDefaults).toHaveBeenCalledTimes(1);
  });
});
