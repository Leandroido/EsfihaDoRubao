/** Categorias disponíveis para organização do cardápio. */
export type ProductCategory =
  | 'esfiha_salgada'
  | 'esfiha_doce'
  | 'bebida'
  | 'combo'
  | 'outros';

/** Sigla de unidade de medida suportada no cadastro (padrões ou customizadas). */
export type IngredientUnit = string;

/** Unidade de medida cadastrada para ingredientes e conversões (ex.: kg, g, cx). */
export interface MeasurementUnit {
  id: string;
  code: string;
  name: string;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para criação ou edição de unidade de medida. */
export interface MeasurementUnitInput {
  code: string;
  name: string;
  active: boolean;
}

/** Regra de conversão entre duas unidades de medida (1 fromUnit = factor toUnit). */
export interface UnitConversion {
  id: string;
  fromUnit: string;
  toUnit: string;
  factor: number;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada para criação ou edição de regra de conversão. */
export interface UnitConversionInput {
  fromUnit: string;
  toUnit: string;
  factor: number;
  active: boolean;
}

/** Ingrediente cadastrado (simples ou composto) para composição de custo do cardápio. */
export interface Ingredient {
  id: string;
  name: string;
  unit: IngredientUnit;
  costCents: number;
  isComposite?: boolean;
  yieldQuantity?: number;
  components?: ProductIngredient[];
  /** Descrições/códigos de fornecedores ou XML memorizados para sugestão automática. */
  supplierAliases?: string[];
  /** Última marca registrada para este ingrediente via nota de compra. */
  lastBrand?: string;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada do formulário de criação ou edição de ingrediente. */
export interface IngredientInput {
  name: string;
  unit: IngredientUnit;
  costCents: number;
  isComposite?: boolean;
  yieldQuantity?: number;
  components?: ProductIngredient[];
  supplierAliases?: string[];
  lastBrand?: string;
  active: boolean;
}

/** Origem da alteração de custo registrada no histórico de preços de um ingrediente. */
export type PriceHistorySource = 'nota_compra' | 'manual';

/** Item alterado ou cadastrado dentro de uma nota de compra. */
export interface PurchaseNoteItem {
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  previousCostCents: number | null;
  newCostCents: number;
  isNew: boolean;
  brand?: string;
  packageQuantity?: number;
  packageUnit?: IngredientUnit;
  totalPriceCents?: number;
  /** Alias transitório (ex.: descrição de XML/cupom) usado para memorização em Ingredient.supplierAliases. */
  supplierAlias?: string;
}

/** Nota de compra registrada para atualização em lote de preços de ingredientes. */
export interface PurchaseNote {
  id: string;
  noteDate: string;
  supplier: string;
  notes: string;
  items: PurchaseNoteItem[];
  itemsCount: number;
  ownerId: string;
  createdAt: string;
}

/** Dados de entrada do formulário de lançamento de nota de compra. */
export interface PurchaseNoteInput {
  noteDate: string;
  supplier: string;
  notes: string;
  items: PurchaseNoteItem[];
}

/** Registro imutável de alteração de custo unitário de um ingrediente. */
export interface IngredientPriceHistoryEntry {
  id: string;
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  previousCostCents: number | null;
  newCostCents: number;
  source: PriceHistorySource;
  noteId: string | null;
  supplier: string;
  noteDate: string;
  brand?: string;
  packageQuantity?: number;
  packageUnit?: IngredientUnit;
  totalPriceCents?: number;
  ownerId: string;
  createdAt: string;
}

/** Ingrediente vinculado a um produto do cardápio com snapshot de custo. */
export interface ProductIngredient {
  ingredientId: string;
  ingredientName: string;
  unit: IngredientUnit;
  quantity: number;
  unitCostCents: number;
  totalCostCents: number;
}

/** Produto componente vinculado a um produto composto (combo/kit) com snapshot de custo. */
export interface ProductComponent {
  productId: string;
  productName: string;
  quantity: number;
  unitCostCents: number;
  totalCostCents: number;
}

/**
 * Item do cardápio persistido no Firestore.
 * Valores monetários sempre em centavos inteiros para evitar erros de ponto flutuante.
 */
export interface Product {
  id: string;
  code?: string;
  name: string;
  category: ProductCategory;
  priceCents: number;
  costCents?: number;
  /** Peso relativo de esforço/forno na fila de preparo (opcional; padrão por categoria/brinde). */
  prepWeight?: number;
  ingredients?: ProductIngredient[];
  isComposite?: boolean;
  components?: ProductComponent[];
  active: boolean;
  unavailable?: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada do formulário de criação ou edição de produto. */
export interface ProductInput {
  code?: string;
  name: string;
  category: ProductCategory;
  priceCents: number;
  costCents?: number;
  prepWeight?: number;
  ingredients?: ProductIngredient[];
  isComposite?: boolean;
  components?: ProductComponent[];
  active: boolean;
  unavailable?: boolean;
}

/** Regiões geográficas simplificadas para agrupamento de rotas e detecção de trajetos opostos. */
export type DeliveryRegion = 'centro' | 'norte' | 'sul' | 'oeste';

/** Taxa de entrega cadastrada por bairro ou região. */
export interface DeliveryZone {
  id: string;
  neighborhood: string;
  feeCents: number;
  /** Tempo médio de deslocamento até o bairro em minutos (opcional; usa fallback da loja). */
  estimatedDeliveryMinutes?: number;
  /** Região usada para agrupar entregas e identificar bairros opostos na mesma saída. */
  region?: DeliveryRegion;
  active: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

/** Dados de entrada do formulário de criação ou edição de taxa de entrega. */
export interface DeliveryZoneInput {
  neighborhood: string;
  feeCents: number;
  estimatedDeliveryMinutes?: number;
  region?: DeliveryRegion;
  active: boolean;
}

/** Propriedades da tela de gestão de cadastros. */
export interface CatalogPageProps {
  ownerId?: string;
  isAdmin?: boolean;
  products: Product[];
  zones: DeliveryZone[];
  ingredients: Ingredient[];
  error: string | null;
  onSaveProduct: (input: ProductInput, editingId?: string) => Promise<string | null>;
  onGenerateMissingProductCodes?: () => Promise<void>;
  onRecodeProductCodes?: () => Promise<{ count: number; error?: string }>;
  onToggleProductActive: (id: string, active: boolean) => Promise<void>;
  onToggleProductUnavailable: (id: string, unavailable: boolean) => Promise<void>;
  onSaveZone: (input: DeliveryZoneInput, editingId?: string) => Promise<string | null>;
  onToggleZoneActive: (id: string, active: boolean) => Promise<void>;
  onDeleteZone?: (id: string) => Promise<void>;
  onSaveIngredient: (input: IngredientInput, editingId?: string) => Promise<string | null>;
  onCreateIngredient: (input: IngredientInput) => Promise<{ id?: string; error?: string }>;
  onToggleIngredientActive: (id: string, active: boolean) => Promise<void>;
  activeSubTab?: 'produtos' | 'ingredientes' | 'embalagens' | 'unidades' | 'notas' | 'taxas' | 'clientes' | 'equipe';
  onChangeSubTab?: (tab: 'produtos' | 'ingredientes' | 'embalagens' | 'unidades' | 'notas' | 'taxas' | 'clientes' | 'equipe') => void;
}

