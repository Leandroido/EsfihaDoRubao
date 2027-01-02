import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CatalogPageProps,
  DeliveryZone,
  Ingredient,
  IngredientPriceHistoryEntry,
  MeasurementUnit,
  Product,
  UnitConversion,
} from '@/src/types/catalog';
import type { PackagingRule } from '@/src/types/packaging';
import type { StaffMember } from '@/src/types/staff';

const {
  subscribeUnitsMock,
  createUnitMock,
  updateUnitMock,
  toggleUnitMock,
  deleteUnitMock,
  seedUnitsMock,
  subscribeConversionsMock,
  createConversionMock,
  updateConversionMock,
  toggleConversionMock,
  deleteConversionMock,
  subscribeNotesMock,
  saveNoteBatchMock,
  fetchPriceHistoryMock,
  listCustomersMock,
  saveCustomerMock,
  deleteCustomerMock,
  subscribeStaffMock,
  createStaffMock,
  updateStaffMock,
  toggleStaffMock,
  deleteStaffMock,
  subscribePackagingMock,
  createPackagingMock,
  updatePackagingMock,
  togglePackagingMock,
  deletePackagingMock,
} = vi.hoisted(() => ({
  subscribeUnitsMock: vi.fn(),
  createUnitMock: vi.fn(),
  updateUnitMock: vi.fn(),
  toggleUnitMock: vi.fn(),
  deleteUnitMock: vi.fn(),
  seedUnitsMock: vi.fn(),
  subscribeConversionsMock: vi.fn(),
  createConversionMock: vi.fn(),
  updateConversionMock: vi.fn(),
  toggleConversionMock: vi.fn(),
  deleteConversionMock: vi.fn(),
  subscribeNotesMock: vi.fn(),
  saveNoteBatchMock: vi.fn(),
  fetchPriceHistoryMock: vi.fn(),
  listCustomersMock: vi.fn(),
  saveCustomerMock: vi.fn(),
  deleteCustomerMock: vi.fn(),
  subscribeStaffMock: vi.fn(),
  createStaffMock: vi.fn(),
  updateStaffMock: vi.fn(),
  toggleStaffMock: vi.fn(),
  deleteStaffMock: vi.fn(),
  subscribePackagingMock: vi.fn(),
  createPackagingMock: vi.fn(),
  updatePackagingMock: vi.fn(),
  togglePackagingMock: vi.fn(),
  deletePackagingMock: vi.fn(),
}));

vi.mock('@/src/services/measurementUnitService', () => ({
  subscribeMeasurementUnits: (...args: unknown[]) => subscribeUnitsMock(...args),
  createMeasurementUnit: (...args: unknown[]) => createUnitMock(...args),
  updateMeasurementUnit: (...args: unknown[]) => updateUnitMock(...args),
  toggleMeasurementUnitActive: (...args: unknown[]) => toggleUnitMock(...args),
  deleteMeasurementUnit: (...args: unknown[]) => deleteUnitMock(...args),
  seedDefaultUnitsAndConversions: (...args: unknown[]) => seedUnitsMock(...args),
}));

vi.mock('@/src/services/unitConversionService', () => ({
  subscribeUnitConversions: (...args: unknown[]) => subscribeConversionsMock(...args),
  createUnitConversion: (...args: unknown[]) => createConversionMock(...args),
  updateUnitConversion: (...args: unknown[]) => updateConversionMock(...args),
  toggleUnitConversionActive: (...args: unknown[]) => toggleConversionMock(...args),
  deleteUnitConversion: (...args: unknown[]) => deleteConversionMock(...args),
}));

vi.mock('@/src/services/purchaseNoteService', () => ({
  subscribePurchaseNotes: (...args: unknown[]) => subscribeNotesMock(...args),
  savePurchaseNoteBatch: (...args: unknown[]) => saveNoteBatchMock(...args),
  fetchIngredientPriceHistory: (...args: unknown[]) => fetchPriceHistoryMock(...args),
}));

vi.mock('@/src/services/customerService', () => ({
  listCustomers: (...args: unknown[]) => listCustomersMock(...args),
  saveCustomerRecord: (...args: unknown[]) => saveCustomerMock(...args),
  deleteCustomerRecord: (...args: unknown[]) => deleteCustomerMock(...args),
}));

vi.mock('@/src/services/staffMemberService', () => ({
  subscribeStaffMembers: (...args: unknown[]) => subscribeStaffMock(...args),
  createStaffMember: (...args: unknown[]) => createStaffMock(...args),
  updateStaffMember: (...args: unknown[]) => updateStaffMock(...args),
  toggleStaffMemberActive: (...args: unknown[]) => toggleStaffMock(...args),
  deleteStaffMember: (...args: unknown[]) => deleteStaffMock(...args),
}));

vi.mock('@/src/services/packagingRuleService', () => ({
  subscribePackagingRules: (...args: unknown[]) => subscribePackagingMock(...args),
  createPackagingRule: (...args: unknown[]) => createPackagingMock(...args),
  updatePackagingRule: (...args: unknown[]) => updatePackagingMock(...args),
  togglePackagingRuleActive: (...args: unknown[]) => togglePackagingMock(...args),
  deletePackagingRule: (...args: unknown[]) => deletePackagingMock(...args),
}));

import { CatalogPage } from '@/src/pages/CatalogPage';

const BASE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    code: '01',
    name: 'Esfiha Carne',
    category: 'esfiha_salgada',
    priceCents: 650,
    costCents: 250,
    ingredients: [
      { ingredientId: 'i1', ingredientName: 'Carne', unit: 'g', quantity: 50, unitCostCents: 5, totalCostCents: 250 },
    ],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'p2',
    code: '02',
    name: 'Refrigerante Lata',
    category: 'bebida',
    priceCents: 800,
    costCents: 0,
    ingredients: [],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
  {
    id: 'c1',
    name: 'Combo 2 Carne',
    category: 'combo',
    priceCents: 1200,
    costCents: 500,
    isComposite: true,
    components: [{ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 }],
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
  },
];

const BASE_INGREDIENTS: Ingredient[] = [
  { id: 'i1', name: 'Queijo', unit: 'kg', costCents: 4000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'i2', name: 'Farinha', unit: 'kg', costCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'i3', name: 'Óleo', unit: 'un', costCents: 800, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const BASE_ZONES: DeliveryZone[] = [
  { id: 'z1', neighborhood: 'Centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const SAMPLE_UNITS: MeasurementUnit[] = [
  { id: 'u1', code: 'kg', name: 'Quilo', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
  { id: 'u2', code: 'g', name: 'Grama', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const SAMPLE_CONVERSIONS: UnitConversion[] = [
  { id: 'c1', fromUnit: 'kg', toUnit: 'g', factor: 1000, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
];

const SAMPLE_STAFF: StaffMember[] = [
  {
    id: 'st-1',
    name: 'Carlos Motoboy',
    role: 'motoboy',
    defaultDailyRateCents: 8000,
    active: true,
    ownerId: 'u1',
    createdAt: '2026-12-20T12:00:00Z',
    updatedAt: '2026-12-20T12:00:00Z',
  },
  {
    id: 'st-2',
    name: 'Ana Atendente',
    role: 'atendente',
    defaultDailyRateCents: 0,
    active: false,
    ownerId: 'u1',
    createdAt: '2026-12-20T12:00:00Z',
    updatedAt: '2026-12-20T12:00:00Z',
  },
];

const HISTORY_ENTRIES: IngredientPriceHistoryEntry[] = [
  {
    id: 'h1',
    ingredientId: 'i1',
    ingredientName: 'Queijo',
    unit: 'kg',
    previousCostCents: 4000,
    newCostCents: 4500,
    source: 'nota_compra',
    noteId: 'n1',
    supplier: 'Laticínio Sul',
    noteDate: '2026-12-21',
    brand: 'Scala',
    packageQuantity: 5,
    packageUnit: 'kg',
    totalPriceCents: 22500,
    ownerId: 'u1',
    createdAt: '',
  },
];

function buildProps(overrides: Partial<CatalogPageProps> = {}): CatalogPageProps {
  return {
    ownerId: 'u1',
    isAdmin: true,
    products: BASE_PRODUCTS,
    ingredients: BASE_INGREDIENTS,
    zones: BASE_ZONES,
    error: null,
    onSaveProduct: vi.fn(async () => null),
    onGenerateMissingProductCodes: vi.fn(async () => {}),
    onRecodeProductCodes: vi.fn(async () => ({ count: 3 })),
    onToggleProductActive: vi.fn(async () => {}),
    onToggleProductUnavailable: vi.fn(async () => {}),
    onSaveZone: vi.fn(async () => null),
    onToggleZoneActive: vi.fn(async () => {}),
    onDeleteZone: vi.fn(async () => {}),
    onSaveIngredient: vi.fn(async () => null),
    onCreateIngredient: vi.fn(async () => ({ id: 'ing-99' })),
    onToggleIngredientActive: vi.fn(async () => {}),
    ...overrides,
  };
}

describe('CatalogPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subscribeUnitsMock.mockImplementation((onData: (items: MeasurementUnit[]) => void) => {
      onData(SAMPLE_UNITS);
      return vi.fn();
    });
    subscribeConversionsMock.mockImplementation((onData: (items: UnitConversion[]) => void) => {
      onData(SAMPLE_CONVERSIONS);
      return vi.fn();
    });
    subscribeNotesMock.mockImplementation((onData: (items: unknown[]) => void) => {
      onData([]);
      return vi.fn();
    });
    subscribeStaffMock.mockImplementation((onData: (items: StaffMember[]) => void) => {
      onData(SAMPLE_STAFF);
      return vi.fn();
    });
    listCustomersMock.mockResolvedValue([]);
    fetchPriceHistoryMock.mockResolvedValue(HISTORY_ENTRIES);
    saveNoteBatchMock.mockResolvedValue(undefined);
    createUnitMock.mockResolvedValue('unit-new');
    createConversionMock.mockResolvedValue('conv-new');
    seedUnitsMock.mockResolvedValue(undefined);
    createStaffMock.mockResolvedValue('st-new');
    updateStaffMock.mockResolvedValue(undefined);
    toggleStaffMock.mockResolvedValue(undefined);
    deleteStaffMock.mockResolvedValue(undefined);
    subscribePackagingMock.mockImplementation((onData: (items: PackagingRule[]) => void) => {
      onData([]);
      return vi.fn();
    });
    createPackagingMock.mockResolvedValue('pkg-new');
    updatePackagingMock.mockResolvedValue(undefined);
    togglePackagingMock.mockResolvedValue(undefined);
    deletePackagingMock.mockResolvedValue(undefined);
  });

  it('exibe lucro, busca por código/nome, filtra por categoria e executa recadastro em lote', async () => {
    const user = userEvent.setup();
    const props = buildProps();
    render(<CatalogPage {...props} />);

    expect(screen.getByText(/Lucro R\$\s*4,00/)).toBeInTheDocument();
    expect(screen.queryByText(/Lucro R\$\s*8,00/)).not.toBeInTheDocument();
    expect(screen.getByText('Composto')).toBeInTheDocument();
    expect(screen.getByText('2x Esfiha Carne')).toBeInTheDocument();
    expect(screen.getByText(/Lucro R\$\s*7,00/)).toBeInTheDocument();

    expect(screen.getByText('01')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gerar códigos' }));
    expect(props.onGenerateMissingProductCodes).toHaveBeenCalledTimes(1);

    const searchInput = screen.getByRole('searchbox', { name: /Buscar produto cadastrado/i });
    await user.type(searchInput, '02');
    expect(screen.getByText('Refrigerante Lata')).toBeInTheDocument();
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
    await user.clear(searchInput);

    await user.click(screen.getByRole('button', { name: 'Bebida (1)' }));
    expect(screen.getByRole('button', { name: 'Bebida (1)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Refrigerante Lata')).toBeInTheDocument();
    expect(screen.queryByText('Esfiha Carne')).not.toBeInTheDocument();
    expect(screen.queryByText('Combo 2 Carne')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Esfiha Doce (0)' }));
    expect(screen.getByText(/Nenhum produto encontrado/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Todas (3)' }));
    await user.type(searchInput, 'carne');
    expect(screen.getByText('Esfiha Carne')).toBeInTheDocument();
    expect(screen.getByText('Combo 2 Carne')).toBeInTheDocument();
    expect(screen.queryByText('Refrigerante Lata')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Recadastrar códigos' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('001–099')).toBeInTheDocument();
    expect(screen.getByText('100–199')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar recadastro' }));
    expect(props.onRecodeProductCodes).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/3 produtos atualizados/i)).toBeInTheDocument();
  });

  it('permite criar produto composto, recalcular códigos por categoria e criar ingrediente inline com Enter', async () => {
    const user = userEvent.setup();
    const singleSalgada: Product[] = [{ ...BASE_PRODUCTS[0], code: '1' }];
    const props = buildProps({ products: singleSalgada, ingredients: [] });
    render(<CatalogPage {...props} />);

    // Criação de produto composto + recálculo de código ao mudar categoria
    await user.click(screen.getByRole('button', { name: /Novo produto/i }));
    const codeInput = screen.getByLabelText('Código');
    const categorySelect = screen.getByLabelText('Categoria');
    expect(codeInput).toHaveValue('002');

    await user.selectOptions(categorySelect, 'esfiha_doce');
    expect(codeInput).toHaveValue('100');

    await user.selectOptions(categorySelect, 'bebida');
    expect(codeInput).toHaveValue('200');

    await user.clear(codeInput);
    await user.type(codeInput, 'C02');

    await user.click(screen.getByRole('button', { name: 'Produto composto' }));
    await user.selectOptions(categorySelect, 'combo');
    await user.clear(codeInput);
    await user.type(codeInput, 'C02');
    await user.type(screen.getByPlaceholderText(/Combo 10 Esfihas/i), 'Combo Duplo');

    await user.selectOptions(screen.getByLabelText('Escolher produto componente'), 'p1');
    const qtyInput = screen.getByLabelText('Quantidade do produto componente');
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.click(screen.getByRole('button', { name: /Usar soma/i }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(props.onSaveProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'C02',
        name: 'Combo Duplo',
        category: 'combo',
        priceCents: 1300,
        costCents: 500,
        isComposite: true,
        ingredients: [],
        components: [
          expect.objectContaining({ productId: 'p1', productName: 'Esfiha Carne', quantity: 2, unitCostCents: 250, totalCostCents: 500 }),
        ],
      }),
      undefined,
    );

    // Edição de produto: recalcula código ao trocar de categoria e restaura código original
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const editCodeInput = screen.getByLabelText('Código');
    const editCategorySelect = screen.getByLabelText('Categoria');
    expect(editCodeInput).toHaveValue('1');

    await user.selectOptions(editCategorySelect, 'esfiha_doce');
    expect(editCodeInput).toHaveValue('100');

    await user.selectOptions(editCategorySelect, 'esfiha_salgada');
    expect(editCodeInput).toHaveValue('1');

    // Novo ingrediente inline com Enter não submete o modal pai
    await user.click(screen.getByRole('button', { name: /Novo ingrediente/i }));
    await user.type(screen.getByLabelText(/Nome do novo ingrediente/i), 'Catupiry');
    await user.type(screen.getByLabelText(/Preço de custo do novo ingrediente/i), '2,50');
    await user.clear(screen.getByLabelText(/Quantidade usada no item/i));
    await user.type(screen.getByLabelText(/Quantidade usada no item/i), '2{Enter}');

    expect(props.onSaveProduct).toHaveBeenCalledTimes(1);
    expect(props.onCreateIngredient).toHaveBeenCalledWith({
      name: 'Catupiry',
      unit: 'un',
      costCents: 250,
      active: true,
    });
    expect(await screen.findByText(/2 un · Catupiry/i)).toBeInTheDocument();
  });

  it('cadastra ingrediente composto e consulta histórico de preços na aba Ingredientes', async () => {
    const user = userEvent.setup();
    const props = buildProps();
    render(<CatalogPage {...props} />);

    await user.click(screen.getByRole('button', { name: /^Ingredientes/i }));

    await user.click(screen.getByRole('button', { name: /Novo ingrediente/i }));
    await user.click(screen.getByRole('button', { name: 'Ingrediente composto' }));
    await user.type(screen.getByPlaceholderText(/Massa de esfiha/i), 'Massa Base');
    await user.clear(screen.getByLabelText(/Rendimento do ingrediente composto/i));
    await user.type(screen.getByLabelText(/Rendimento do ingrediente composto/i), '10');

    await user.selectOptions(screen.getByLabelText(/Escolher insumo componente/i), 'i2');
    await user.clear(screen.getByLabelText(/Quantidade do insumo componente/i));
    await user.type(screen.getByLabelText(/Quantidade do insumo componente/i), '2');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.selectOptions(screen.getByLabelText(/Escolher insumo componente/i), 'i3');
    await user.clear(screen.getByLabelText(/Quantidade do insumo componente/i));
    await user.type(screen.getByLabelText(/Quantidade do insumo componente/i), '1');
    await user.click(screen.getByRole('button', { name: /Incluir/i }));

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(props.onSaveIngredient).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Massa Base',
        isComposite: true,
        yieldQuantity: 10,
        costCents: 200,
        components: expect.arrayContaining([
          expect.objectContaining({ ingredientId: 'i2', quantity: 2, totalCostCents: 1200 }),
          expect.objectContaining({ ingredientId: 'i3', quantity: 1, totalCostCents: 800 }),
        ]),
      }),
      undefined,
    );

    await user.click(screen.getAllByRole('button', { name: /Histórico/i })[0]);
    expect(fetchPriceHistoryMock).toHaveBeenCalledWith('i1');
    expect(await screen.findByText(/21\/12\/2026 · Nota de compra/i)).toBeInTheDocument();
    expect(screen.getByText(/Laticínio Sul/i)).toBeInTheDocument();
    expect(screen.getByText(/Marca: Scala/i)).toBeInTheDocument();
    expect(screen.getByText(/5 kg por R\$\s*225,00/i)).toBeInTheDocument();
  });

  it('lança nota de compra com busca dinâmica, marca, embalagem, cálculo unitário e cadastro rápido', async () => {
    const user = userEvent.setup();
    render(<CatalogPage {...buildProps()} />);

    await user.click(screen.getByRole('button', { name: /^Notas/i }));
    await user.type(screen.getByPlaceholderText(/Atacadão/i), 'Laticínio Sul');

    await user.type(screen.getByRole('combobox', { name: /Selecionar ingrediente para nota/i }), 'queijo');
    await user.click(await screen.findByRole('button', { name: /Queijo/i }));

    await user.type(screen.getByLabelText(/Marca do ingrediente na nota/i), 'Scala');
    const qtyInput = screen.getByLabelText(/Quantidade da embalagem/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    await user.type(screen.getByLabelText(/Preço total pago na nota/i), '90,00');
    expect(screen.getByText(/R\$\s*45,00\s*\/\s*kg/i)).toBeInTheDocument();
    expect(screen.getByText(/\+12,5%/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Incluir$/i }));

    await user.type(screen.getByRole('combobox', { name: /Selecionar ingrediente para nota/i }), 'Requeijão');
    await user.click(await screen.findByRole('button', { name: /\+ Cadastrar 'Requeijão'/i }));
    await user.selectOptions(screen.getByLabelText(/Unidade base do novo ingrediente/i), 'kg');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await user.type(screen.getByLabelText(/Preço total pago na nota/i), '28,50{Enter}');

    await user.click(screen.getByRole('button', { name: /Salvar nota e atualizar preços/i }));

    await waitFor(() => {
      expect(saveNoteBatchMock).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          supplier: 'Laticínio Sul',
          items: [
            expect.objectContaining({
              ingredientId: 'i1',
              brand: 'Scala',
              packageQuantity: 2,
              packageUnit: 'kg',
              totalPriceCents: 9000,
              previousCostCents: 4000,
              newCostCents: 4500,
              isNew: false,
            }),
            expect.objectContaining({
              ingredientName: 'Requeijão',
              unit: 'kg',
              previousCostCents: null,
              newCostCents: 2850,
              isNew: true,
            }),
          ],
        }),
        BASE_INGREDIENTS,
      );
    });
  });

  it('importa XML NF-e, sinaliza vínculos automático, sugerido e novo, e permite vincular antes de salvar', async () => {
    const user = userEvent.setup();
    const ingredientsWithAlias: Ingredient[] = [
      { ...BASE_INGREDIENTS[0], supplierAliases: ['7891112223334'] },
      BASE_INGREDIENTS[1],
      BASE_INGREDIENTS[2],
    ];
    render(<CatalogPage {...buildProps({ ingredients: ingredientsWithAlias })} />);

    await user.click(screen.getByRole('button', { name: /^Notas/i }));
    const xml = `<nfeProc><NFe><infNFe>
      <ide><dhEmi>2026-12-23T09:00:00-03:00</dhEmi></ide>
      <emit><xNome>Atacadão XML</xNome></emit>
      <det nItem="1"><prod><cEAN>7891112223334</cEAN><xProd>QUEIJO BARRA</xProd><uCom>KG</uCom><qCom>2</qCom><vProd>90.00</vProd></prod></det>
      <det nItem="2"><prod><cEAN>SEM GTIN</cEAN><xProd>FARINHA PCT 5KG</xProd><uCom>KG</uCom><qCom>5</qCom><vProd>35.00</vProd></prod></det>
      <det nItem="3"><prod><cEAN>7890000000001</cEAN><xProd>ITEM DESCONHECIDO</xProd><uCom>UN</uCom><qCom>4</qCom><vProd>40.00</vProd></prod></det>
    </infNFe></NFe></nfeProc>`;
    const file = new File([xml], 'nota.xml', { type: 'application/xml' });
    await user.upload(screen.getByLabelText(/Importar XML NF-e/i), file);

    expect(await screen.findByText(/XML importado: 3 itens/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Atacadão/i)).toHaveValue('Atacadão XML');
    expect(screen.getByText('Vínculo automático')).toBeInTheDocument();
    expect(screen.getByText('Sugerido')).toBeInTheDocument();
    expect(screen.getByText('Novo / Sem vínculo')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Vincular ingrediente de ITEM DESCONHECIDO/i), 'i3');
    await user.click(screen.getByRole('button', { name: /Salvar nota e atualizar preços/i }));

    await waitFor(() => {
      expect(saveNoteBatchMock).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          noteDate: '2026-12-23',
          supplier: 'Atacadão XML',
          items: [
            expect.objectContaining({ ingredientId: 'i1', newCostCents: 4500, supplierAlias: '7891112223334' }),
            expect.objectContaining({ ingredientId: 'i2', newCostCents: 700, supplierAlias: 'FARINHA PCT 5KG' }),
            expect.objectContaining({ ingredientId: 'i3', newCostCents: 1000, isNew: false, supplierAlias: '7890000000001' }),
          ],
        }),
        ingredientsWithAlias,
      );
    });
  });

  it('importa texto de cupom fiscal SEFAZ via modal Colar Texto Cupom, revisa vínculos e salva aliases', async () => {
    const user = userEvent.setup();
    const ingredientsWithAlias: Ingredient[] = [
      { ...BASE_INGREDIENTS[0], supplierAliases: ['12345'] },
      BASE_INGREDIENTS[1],
      BASE_INGREDIENTS[2],
    ];
    render(<CatalogPage {...buildProps({ ingredients: ingredientsWithAlias })} />);

    await user.click(screen.getByRole('button', { name: /^Notas/i }));
    await user.click(screen.getByRole('button', { name: /Colar Texto Cupom/i }));

    expect(screen.getByRole('dialog', { name: /Colar Texto Cupom/i })).toBeInTheDocument();
    expect(screen.getByText(/Leia o QR Code do cupom fiscal com a câmera do celular/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Processar Itens/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Cole o texto do cupom fiscal/i);

    const receiptText = [
      'MERCADO BOM PRECO LTDA',
      'Extrato SAT - Emissão: 24/12/2026 11:00:00',
      'QUEIJO MUSSARELA (Código: 12345) Qtde.: 2 UN: KG Vl. Unit.: 45,00 Vl. Total: 90,00',
      'FARINHA PCT 5KG (Código: 222) Qtde.: 5 UN: KG Vl. Unit.: 7,00 Vl. Total: 35,00',
      'TEMPERO NOVO (Código: 999) Qtde.: 2 UN: UN Vl. Unit.: 12,00 Vl. Total: 24,00',
    ].join('\n');

    await user.type(screen.getByLabelText(/Texto do cupom fiscal/i), receiptText);
    await user.click(screen.getByRole('button', { name: /Processar Itens/i }));

    expect(await screen.findByText(/Cupom importado: 3 itens/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Atacadão/i)).toHaveValue('MERCADO BOM PRECO LTDA');
    expect(screen.getByText('Vínculo automático')).toBeInTheDocument();
    expect(screen.getByText('Sugerido')).toBeInTheDocument();
    expect(screen.getByText('Novo / Sem vínculo')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Vincular ingrediente de TEMPERO NOVO/i), 'i3');
    await user.click(screen.getByRole('button', { name: /Salvar nota e atualizar preços/i }));

    await waitFor(() => {
      expect(saveNoteBatchMock).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({
          noteDate: '2026-12-24',
          supplier: 'MERCADO BOM PRECO LTDA',
          items: [
            expect.objectContaining({ ingredientId: 'i1', newCostCents: 4500, supplierAlias: '12345' }),
            expect.objectContaining({ ingredientId: 'i2', newCostCents: 700, supplierAlias: '222' }),
            expect.objectContaining({ ingredientId: 'i3', newCostCents: 1200, isNew: false, supplierAlias: '999' }),
          ],
        }),
        ingredientsWithAlias,
      );
    });
  });

  it('gerencia unidades de medida, conversões, simulador e carga de padrões na aba Unidades', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CatalogPage {...buildProps()} />);

    await user.click(screen.getByRole('button', { name: /^Unidades/i }));
    expect(screen.getByText('1 kg = 1.000 g')).toBeInTheDocument();
    expect(screen.getByText('= 1.000 g')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Nova unidade/i }));
    await user.type(screen.getByLabelText(/Sigla/i), 'cx');
    await user.type(screen.getByLabelText(/Nome da unidade/i), 'Caixa');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(createUnitMock).toHaveBeenCalledWith('u1', { code: 'cx', name: 'Caixa', active: true });

    await user.click(screen.getByRole('button', { name: /Nova conversão/i }));
    const conversionForm = screen.getByRole('button', { name: 'Salvar' }).closest('form')!;
    await user.selectOptions(within(conversionForm).getByLabelText(/De \(1 unidade\)/i), 'l');
    await user.selectOptions(within(conversionForm).getByLabelText(/^Para$/i), 'ml');
    await user.click(within(conversionForm).getByRole('button', { name: 'Salvar' }));
    expect(createConversionMock).toHaveBeenCalledWith('u1', {
      fromUnit: 'l',
      toUnit: 'ml',
      factor: 1000,
      active: true,
    });

    subscribeUnitsMock.mockImplementation((onData: (items: MeasurementUnit[]) => void) => {
      onData([]);
      return vi.fn();
    });
    subscribeConversionsMock.mockImplementation((onData: (items: UnitConversion[]) => void) => {
      onData([]);
      return vi.fn();
    });
    rerender(<CatalogPage {...buildProps({ ownerId: 'u2', isAdmin: false })} />);
    await user.click(screen.getByRole('button', { name: /Carregar padrões/i }));
    expect(seedUnitsMock).toHaveBeenCalledWith('u2');
  });

  it('restringe exclusão de taxas de entrega para admin e exige confirmação', async () => {
    const user = userEvent.setup();
    const onDeleteZone = vi.fn(async () => {});
    const { rerender } = render(<CatalogPage {...buildProps({ isAdmin: false, onDeleteZone })} />);

    await user.click(screen.getByRole('button', { name: /^Taxas/i }));
    expect(screen.queryByRole('button', { name: /Excluir taxa Centro/i })).not.toBeInTheDocument();

    rerender(<CatalogPage {...buildProps({ isAdmin: true, onDeleteZone })} />);

    await user.click(screen.getByRole('button', { name: /Excluir taxa Centro/i }));
    expect(screen.getByRole('dialog', { name: /Excluir taxa Centro/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onDeleteZone).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Excluir taxa Centro/i }));
    await user.click(screen.getByRole('button', { name: 'Excluir taxa' }));
    expect(onDeleteZone).toHaveBeenCalledWith('z1');
  });

  it('gerencia membros da equipe apenas para admin (estado vazio, criação, edição, ativação e exclusão)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CatalogPage {...buildProps({ isAdmin: false })} />);
    expect(screen.queryByRole('button', { name: /^Equipe/i })).not.toBeInTheDocument();

    rerender(<CatalogPage {...buildProps({ isAdmin: true })} />);
    await user.click(screen.getByRole('button', { name: /^Equipe/i }));

    expect(screen.getAllByText('Carlos Motoboy').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/80,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Novo membro/i }));
    await user.type(screen.getByLabelText(/^Nome$/i), 'João Ajudante');
    await user.selectOptions(screen.getByLabelText(/^Cargo$/i), 'ajudante');
    await user.type(screen.getByLabelText(/Diária padrão/i), '60,00');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(createStaffMock).toHaveBeenCalledWith('u1', {
      name: 'João Ajudante',
      role: 'ajudante',
      defaultDailyRateCents: 6000,
      active: true,
    });

    await user.click(screen.getAllByRole('button', { name: /Editar/i })[0]);
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(updateStaffMock).toHaveBeenCalledWith('st-1', {
      name: 'Carlos Motoboy',
      role: 'motoboy',
      defaultDailyRateCents: 8000,
      active: true,
    });

    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    expect(toggleStaffMock).toHaveBeenCalledWith('st-1', false);

    await user.click(screen.getByRole('button', { name: 'Excluir membro Carlos Motoboy' }));
    const deleteDialog = screen.getByRole('dialog');
    await user.click(within(deleteDialog).getByRole('button', { name: 'Excluir membro' }));
    expect(deleteStaffMock).toHaveBeenCalledWith('st-1');

    subscribeStaffMock.mockImplementation((onData: (items: StaffMember[]) => void) => {
      onData([]);
      return vi.fn();
    });
    rerender(<CatalogPage {...buildProps({ ownerId: 'u3', isAdmin: true })} />);
    expect(screen.getByText(/Exemplo: Esfiheiro, Ajudante, Atendente, Motoboy/i)).toBeInTheDocument();
  });

  it('salva peso no preparo opcional do produto e tempo/região opcionais da taxa de entrega', async () => {
    const user = userEvent.setup();
    const props = buildProps();
    render(<CatalogPage {...props} />);

    await user.click(screen.getByRole('button', { name: /Novo produto/i }));
    const prepWeightInput = screen.getByLabelText(/Peso no preparo/i);
    expect(prepWeightInput).toHaveAttribute('placeholder', expect.stringMatching(/0 bebida, 1 comida/i));
    await user.type(screen.getByPlaceholderText(/Esfiha de Carne/i), 'Esfiha Especial');
    await user.type(screen.getByPlaceholderText('6,50'), '10,00');
    await user.type(prepWeightInput, '2.5');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(props.onSaveProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Esfiha Especial',
        priceCents: 1000,
        prepWeight: 2.5,
      }),
      undefined,
    );

    await user.click(screen.getByRole('button', { name: /^Taxas/i }));
    await user.click(screen.getByRole('button', { name: /Nova taxa/i }));
    await user.type(screen.getByPlaceholderText(/Ex\.: Centro/i), 'Vila Norte');
    await user.type(screen.getByPlaceholderText('7,00'), '8,00');
    await user.type(screen.getByLabelText(/Tempo médio de entrega/i), '22');
    await user.selectOptions(screen.getByLabelText(/Região\/Sentido/i), 'norte');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(props.onSaveZone).toHaveBeenCalledWith(
      {
        neighborhood: 'Vila Norte',
        feeCents: 800,
        estimatedDeliveryMinutes: 22,
        region: 'norte',
        active: true,
      },
      undefined,
    );
  });

  it('filtra ingredientes por nome sem acentos, taxas por bairro/região e equipe por nome em tempo real', async () => {
    const user = userEvent.setup();
    const zonesWithRegions: DeliveryZone[] = [
      { id: 'z1', neighborhood: 'Centro', region: 'centro', feeCents: 600, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z2', neighborhood: 'Indaiá', region: 'sul', feeCents: 700, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'z3', neighborhood: 'Massaguaçu', region: 'norte', feeCents: 1200, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    render(<CatalogPage {...buildProps({ zones: zonesWithRegions })} />);

    await user.click(screen.getByRole('button', { name: /^Ingredientes/i }));
    const ingredientSearch = screen.getByRole('searchbox', { name: 'Buscar ingredientes' });
    await user.type(ingredientSearch, 'oleo');
    expect(screen.getByText('Óleo')).toBeInTheDocument();
    expect(screen.queryByText('Queijo')).not.toBeInTheDocument();
    expect(screen.queryByText('Farinha')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByText('Queijo')).toBeInTheDocument();
    await user.type(ingredientSearch, 'chocolate');
    expect(screen.getByText('Nenhum ingrediente encontrado para a busca.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Taxas/i }));
    const zoneSearch = screen.getByRole('searchbox', { name: 'Buscar taxas ou bairros' });
    await user.type(zoneSearch, 'indaia');
    expect(screen.getByText('Indaiá')).toBeInTheDocument();
    expect(screen.queryByText('Centro')).not.toBeInTheDocument();
    expect(screen.queryByText('Massaguaçu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));
    await user.type(zoneSearch, 'Norte');
    expect(screen.getByText('Massaguaçu')).toBeInTheDocument();
    expect(screen.queryByText('Indaiá')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));
    await user.type(zoneSearch, 'inexistente');
    expect(screen.getByText('Nenhuma taxa encontrada para a busca.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Equipe/i }));
    const staffSearch = screen.getByRole('searchbox', { name: 'Buscar equipe' });
    await user.type(staffSearch, 'atend');
    expect(screen.getByRole('button', { name: 'Excluir membro Ana Atendente' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir membro Carlos Motoboy' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByRole('button', { name: 'Excluir membro Carlos Motoboy' })).toBeInTheDocument();
    await user.type(staffSearch, 'zelador');
    expect(screen.getByText('Nenhum membro encontrado para a busca.')).toBeInTheDocument();
  });

  it('gerencia aba Embalagens (padrões, cadastro com insumo vinculado e simulador rápido)', async () => {
    const user = userEvent.setup();
    const SAMPLE_PACKAGING: PackagingRule[] = [
      { id: 'pk-1', category: 'esfiha_salgada', name: 'Caixa P', maxUnits: 4, unitCostCents: 80, ingredientId: null, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'pk-2', category: 'esfiha_salgada', name: 'Caixa M', maxUnits: 8, unitCostCents: 130, ingredientId: null, active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
      { id: 'pk-3', category: 'esfiha_doce', name: 'Embalagem Doce', maxUnits: 6, unitCostCents: 100, ingredientId: 'i3', active: true, ownerId: 'u1', createdAt: '', updatedAt: '' },
    ];
    subscribePackagingMock.mockImplementation((onData: (items: PackagingRule[]) => void) => {
      onData(SAMPLE_PACKAGING);
      return vi.fn();
    });
    render(<CatalogPage {...buildProps()} />);

    await user.click(screen.getByRole('button', { name: /^Embalagens \(3\)/i }));
    expect(screen.getByText('Até 4 un.')).toBeInTheDocument();
    expect(screen.getByText('De 5 a 8 un.')).toBeInTheDocument();
    expect(screen.getByText(/Insumo: Óleo/i)).toBeInTheDocument();

    // Carregar padrões cria apenas o preset faltante (Caixa G até 15 un.)
    await user.click(screen.getByRole('button', { name: /Carregar padrões/i }));
    expect(createPackagingMock).toHaveBeenCalledTimes(1);
    expect(createPackagingMock).toHaveBeenCalledWith(
      { category: 'esfiha_salgada', name: 'Caixa G', maxUnits: 15, unitCostCents: 0, ingredientId: null, active: true },
      'u1',
    );

    // Simulador rápido: 5 salgadas (Caixa M R$ 1,30) + 2 doces (Óleo R$ 8,00) = R$ 9,30
    const simSalgada = screen.getByLabelText('Simular Esfirra Salgada');
    const simDoce = screen.getByLabelText('Simular Esfirra Doce');
    await user.clear(simSalgada);
    await user.type(simSalgada, '5');
    await user.clear(simDoce);
    await user.type(simDoce, '2');
    expect(screen.getByText(/Total: R\$\s*9,30/)).toBeInTheDocument();

    // Cadastro com vínculo de insumo
    await user.click(screen.getByRole('button', { name: /Nova embalagem/i }));
    await user.selectOptions(screen.getByLabelText('Categoria'), 'esfiha_salgada');
    await user.type(screen.getByLabelText(/Capacidade máx/i), '20');
    await user.type(screen.getByLabelText(/Nome da embalagem/i), 'Caixa Família');
    await user.selectOptions(screen.getByLabelText(/Vincular a insumo/i), 'i3');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(createPackagingMock).toHaveBeenCalledWith(
      { category: 'esfiha_salgada', name: 'Caixa Família', maxUnits: 20, unitCostCents: 800, ingredientId: 'i3', active: true },
      'u1',
    );
  });
});
