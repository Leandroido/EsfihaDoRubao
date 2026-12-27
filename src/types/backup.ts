/** Chaves de coleções suportadas no arquivo de backup JSON. */
export type BackupCollectionKey =
  | 'measurementUnits'
  | 'unitConversions'
  | 'ingredients'
  | 'products'
  | 'deliveryZones'
  | 'customers'
  | 'expenseTypes'
  | 'dailyExpenses'
  | 'purchaseNotes'
  | 'ingredientPriceHistory'
  | 'orders'
  | 'storeSettings'
  | 'invitedUsers';

/** Registro genérico exportado com o ID original do documento no Firestore. */
export interface BackupRecord {
  id: string;
  [key: string]: unknown;
}

/** Estrutura completa do arquivo .json de backup da loja. */
export interface BackupPayload {
  format: 'esfiha-do-rubao-backup';
  version: 1;
  exportedAt: string;
  data: {
    measurementUnits: BackupRecord[];
    unitConversions: BackupRecord[];
    ingredients: BackupRecord[];
    products: BackupRecord[];
    deliveryZones: BackupRecord[];
    customers: BackupRecord[];
    expenseTypes: BackupRecord[];
    dailyExpenses: BackupRecord[];
    purchaseNotes: BackupRecord[];
    ingredientPriceHistory: BackupRecord[];
    orders: BackupRecord[];
    storeSettings: Record<string, unknown> | null;
    invitedUsers: BackupRecord[];
  };
}

/** Contagem de registros por coleção em um arquivo de backup. */
export type BackupCounts = Record<BackupCollectionKey, number>;

/** Resultado resumido após importar um backup JSON para o Firestore. */
export interface BackupImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

/** Rótulos legíveis para exibição das coleções no painel de importação/exportação. */
export const BACKUP_COLLECTION_LABELS: Record<BackupCollectionKey, string> = {
  measurementUnits: 'Unidades de medida',
  unitConversions: 'Conversões de unidades',
  ingredients: 'Ingredientes',
  products: 'Produtos',
  deliveryZones: 'Taxas de entrega',
  customers: 'Clientes',
  expenseTypes: 'Cadastro de gastos',
  dailyExpenses: 'Gastos diários',
  purchaseNotes: 'Notas de compra',
  ingredientPriceHistory: 'Histórico de preços',
  orders: 'Pedidos',
  storeSettings: 'Chave Pix e configurações',
  invitedUsers: 'Usuários convidados',
};

/** Ordem canônica das coleções incluídas no backup JSON (expenseTypes antes de dailyExpenses). */
export const ALL_BACKUP_KEYS: BackupCollectionKey[] = [
  'measurementUnits',
  'unitConversions',
  'ingredients',
  'products',
  'deliveryZones',
  'customers',
  'expenseTypes',
  'dailyExpenses',
  'purchaseNotes',
  'ingredientPriceHistory',
  'orders',
  'storeSettings',
  'invitedUsers',
];
