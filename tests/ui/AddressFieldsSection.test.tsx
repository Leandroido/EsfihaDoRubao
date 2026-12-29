import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddressFieldsSection } from '@/src/components/AddressFieldsSection';
import type { DeliveryZone, DeliveryZoneInput } from '@/src/types/catalog';
import type { OrderAddress } from '@/src/types/order';

import type { AddressSuggestion } from '@/src/services/addressLookupService';

let mockSuggestions: AddressSuggestion[] = [];
const clearSuggestionsMock = vi.fn();

vi.mock('@/src/hooks/useAddressLookup', () => ({
  useAddressLookup: () => ({
    suggestions: mockSuggestions,
    loading: false,
    error: null,
    lookupCep: vi.fn(),
    queryStreet: vi.fn(),
    clearSuggestions: clearSuggestionsMock,
  }),
}));

const INITIAL_ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 500, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

function Harness({
  initialZones = INITIAL_ZONES,
  onSaveZone = vi.fn(async () => null),
  onCreateZoneInline,
}: {
  initialZones?: DeliveryZone[];
  onSaveZone?: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onCreateZoneInline?: (input: DeliveryZoneInput) => Promise<{ id?: string; error?: string }>;
}) {
  const [zones, setZones] = useState<DeliveryZone[]>(initialZones);
  const [address, setAddress] = useState<OrderAddress>({
    cep: '',
    city: 'São José dos Campos',
    state: 'SP',
    street: '',
    number: '',
    neighborhood: '',
    complement: '',
  });
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [customFeeText, setCustomFeeText] = useState('');
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const handleCreate = onCreateZoneInline
    ? async (input: DeliveryZoneInput) => {
        const res = await onCreateZoneInline(input);
        if (res.id) {
          setZones((prev) => [
            ...prev,
            { id: res.id!, ...input, ownerId: 'u1', createdAt: '', updatedAt: '' },
          ]);
        }
        return res;
      }
    : undefined;

  const handleSave = async (input: DeliveryZoneInput, editingId?: string) => {
    const err = await onSaveZone(input, editingId);
    if (!err && editingId) {
      setZones((prev) => prev.map((z) => (z.id === editingId ? { ...z, ...input } : z)));
    }
    return err;
  };

  return (
    <AddressFieldsSection
      address={address}
      zones={zones}
      selectedZoneId={selectedZoneId}
      customFeeText={customFeeText}
      pendingFeeZoneIds={pendingIds}
      onUpdateAddress={(field, value) => setAddress((prev) => ({ ...prev, [field]: value }))}
      onSelectZone={(zoneId, neighborhoodOverride) => {
        setSelectedZoneId(zoneId);
        if (neighborhoodOverride !== undefined && zoneId !== 'custom') {
          setAddress((prev) => ({ ...prev, neighborhood: neighborhoodOverride }));
        }
      }}
      onUpdateCustomFee={setCustomFeeText}
      onMarkZoneFeePending={(id) => setPendingIds((prev) => (prev.includes(id) ? prev : [...prev, id]))}
      onClearZoneFeePending={(id) => setPendingIds((prev) => prev.filter((item) => item !== id))}
      onSaveZone={handleSave}
      onCreateZoneInline={handleCreate}
    />
  );
}

describe('AddressFieldsSection', () => {
  beforeEach(() => {
    mockSuggestions = [];
    clearSuggestionsMock.mockReset();
  });

  it('oculta CEP e Cidade e mantém Rua antes de Número', () => {
    render(<Harness />);
    expect(screen.queryByLabelText('CEP')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument();

    const inputs = screen.getAllByRole('textbox');
    const streetIdx = inputs.indexOf(screen.getByLabelText('Rua ou Avenida'));
    const numberIdx = inputs.indexOf(screen.getByLabelText('Número'));
    expect(streetIdx).toBeGreaterThanOrEqual(0);
    expect(numberIdx).toBeGreaterThan(streetIdx);
  });

  it('usa campo unificado de bairro/taxa sem input duplicado e permite editar taxa inline', async () => {
    const user = userEvent.setup();
    const onSaveZone = vi.fn(async () => null);
    render(<Harness onSaveZone={onSaveZone} />);

    expect(screen.queryByPlaceholderText('Bairro *')).not.toBeInTheDocument();
    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.click(combobox);
    await user.click(screen.getByRole('button', { name: /^Centro/i }));

    expect(combobox).toHaveValue('Centro — R$\u00A05,00');

    await user.click(screen.getByRole('button', { name: /Editar taxa do bairro selecionado/i }));
    const feeInput = screen.getByDisplayValue('5,00');
    await user.clear(feeInput);
    await user.type(feeInput, '8,50');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(onSaveZone).toHaveBeenCalledWith(
        { neighborhood: 'Centro', feeCents: 850, active: true },
        'z1',
      );
    });
    expect(combobox).toHaveValue('Centro — R$\u00A08,50');
  });

  it('seleciona bairro automaticamente quando sugestão de rua retorna bairro existente', async () => {
    const user = userEvent.setup();
    mockSuggestions = [{
      cep: '12200-000',
      street: 'Rua Principal',
      neighborhood: 'centro',
      city: 'São José dos Campos',
      state: 'SP',
    }];

    render(<Harness />);
    await user.click(screen.getByRole('option', { name: /Rua Principal/i }));

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue(
        'Centro — R$\u00A05,00',
      );
    });
    expect(clearSuggestionsMock).toHaveBeenCalledTimes(1);
  });

  it('pré-cadastra bairro novo da sugestão de rua marcado em vermelho e limpa alerta ao salvar taxa inline', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-new' }));
    const onSaveZone = vi.fn(async () => null);
    mockSuggestions = [{
      cep: '12245-000',
      street: 'Av. das Flores',
      neighborhood: 'Vila Nova',
      city: 'São José dos Campos',
      state: 'SP',
    }];

    render(<Harness onCreateZoneInline={onCreateZoneInline} onSaveZone={onSaveZone} />);
    await user.click(screen.getByRole('option', { name: /Av\. das Flores/i }));

    await waitFor(() => {
      expect(onCreateZoneInline).toHaveBeenCalledWith({
        neighborhood: 'Vila Nova',
        feeCents: 0,
        active: true,
      });
    });

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveValue('Vila Nova — Sem taxa');
    expect(screen.getByText(/Novo bairro pré-cadastrado/i)).toBeInTheDocument();

    const inlineFeeInput = screen.getByLabelText('Valor da taxa do novo bairro');
    await user.type(inlineFeeInput, '9,00');
    await user.click(screen.getByRole('button', { name: 'Salvar taxa' }));

    await waitFor(() => {
      expect(onSaveZone).toHaveBeenCalledWith(
        { neighborhood: 'Vila Nova', feeCents: 900, active: true },
        'z-new',
      );
    });
    expect(combobox).not.toHaveAttribute('aria-invalid');
    expect(combobox).toHaveValue('Vila Nova — R$\u00A09,00');
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });

  it('permite cadastrar nova taxa/bairro direto pela lista de busca', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-extra' }));
    render(<Harness onCreateZoneInline={onCreateZoneInline} />);

    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    await user.type(combobox, 'Jardim Sul');
    await user.click(screen.getByRole('button', { name: /Cadastrar «Jardim Sul»/i }));

    expect(screen.getByDisplayValue('Jardim Sul')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText('7,00'), '12,00');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(onCreateZoneInline).toHaveBeenCalledWith({
        neighborhood: 'Jardim Sul',
        feeCents: 1200,
        active: true,
      });
    });
    expect(combobox).toHaveValue('Jardim Sul — R$\u00A012,00');
  });

  it('pula Bairro/Taxa ao pressionar Tab no campo Número quando a taxa já está preenchida', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const numberInput = screen.getByLabelText('Número');
    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    const complementInput = screen.getByPlaceholderText(/Complemento \/ Ponto de referência/i);

    await user.click(numberInput);
    await user.tab();
    expect(combobox).toHaveFocus();

    await user.click(screen.getByRole('button', { name: /^Centro/i }));
    await user.click(numberInput);
    await user.tab();
    expect(complementInput).toHaveFocus();
  });

  it('navega sugestões de rua com setas e Enter sem Tab, foca Número primeiro e depois o valor da taxa pendente', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-novo' }));
    mockSuggestions = [
      { cep: '11660-001', street: 'Rua Um', neighborhood: 'Centro', city: 'Caraguatatuba', state: 'SP' },
      { cep: '11660-002', street: 'Rua Dois', neighborhood: 'Bairro Novo', city: 'Caraguatatuba', state: 'SP' },
    ];

    render(<Harness onCreateZoneInline={onCreateZoneInline} />);

    const streetInput = screen.getByLabelText('Rua ou Avenida');
    await user.click(streetInput);
    await user.keyboard('{ArrowDown}{Enter}');

    await waitFor(() => {
      expect(onCreateZoneInline).toHaveBeenCalledWith({
        neighborhood: 'Bairro Novo',
        feeCents: 0,
        active: true,
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Número')).toHaveFocus();
    });

    await user.tab();
    expect(screen.getByLabelText('Valor da taxa do novo bairro')).toHaveFocus();
  });

  it('fecha a lista de sugestões ao sair do campo Rua e ainda permite clicar em uma sugestão com o campo focado', async () => {
    const user = userEvent.setup();
    mockSuggestions = [
      { cep: '12200-000', street: 'Rua Principal', neighborhood: 'centro', city: 'São José dos Campos', state: 'SP' },
    ];

    render(<Harness />);
    const streetInput = screen.getByLabelText('Rua ou Avenida');

    await user.click(streetInput);
    await user.tab();
    expect(screen.getByLabelText('Número')).toHaveFocus();
    expect(clearSuggestionsMock).toHaveBeenCalledTimes(1);

    clearSuggestionsMock.mockClear();
    await user.click(streetInput);
    await user.click(screen.getByRole('option', { name: /Rua Principal/i }));

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue(
        'Centro — R$\u00A05,00',
      );
      expect(screen.getByLabelText('Número')).toHaveFocus();
    });
    expect(clearSuggestionsMock).toHaveBeenCalled();
  });

  it('resolve bairro já cadastrado no autopreenchimento do navegador sem sugerir novo cadastro', () => {
    render(
      <Harness
        initialZones={[
          { id: 'z1', neighborhood: 'Jardim América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
        ]}
      />,
    );
    const combobox = screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i });
    fireEvent.change(combobox, { target: { value: 'Jd. América' } });

    expect(combobox).toHaveValue('Jardim América — R$\u00A08,00');
    expect(screen.queryByRole('button', { name: /Cadastrar/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });

  it('vincula bairro equivalente do ViaCEP sem pré-cadastrar duplicado', async () => {
    const user = userEvent.setup();
    const onCreateZoneInline = vi.fn(async () => ({ id: 'z-dup' }));
    mockSuggestions = [{
      cep: '11660-000',
      street: 'Rua das Palmeiras',
      neighborhood: 'Jardim América',
      city: 'Caraguatatuba',
      state: 'SP',
    }];

    render(
      <Harness
        initialZones={[
          { id: 'z1', neighborhood: 'Jd. América', feeCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
        ]}
        onCreateZoneInline={onCreateZoneInline}
      />,
    );
    await user.click(screen.getByRole('option', { name: /Rua das Palmeiras/i }));

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Buscar bairro ou taxa de entrega/i })).toHaveValue(
        'Jd. América — R$\u00A08,00',
      );
    });
    expect(onCreateZoneInline).not.toHaveBeenCalled();
    expect(screen.queryByText(/Novo bairro pré-cadastrado/i)).not.toBeInTheDocument();
  });
});
