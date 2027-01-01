/** Configurações editáveis da loja (Pix, endereço de saída e parâmetros de prazo de preparo/entrega). */
export interface StoreSettings {
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
  /** Endereço completo da loja usado como origem nas rotas do Google Maps. */
  storeAddress?: string;
  /** Tempo fixo mínimo de preparo/forno em minutos (padrão: 10). */
  basePrepMinutes?: number;
  /** Capacidade média de pesos de preparo processados por minuto (padrão: 2). */
  kitchenCapacityPerMin?: number;
  /** Tempo padrão de entrega quando o bairro não informar previsão própria (padrão: 15). */
  defaultDeliveryMinutes?: number;
  /** Intervalo máximo em minutos entre pedidos consecutivos para manter no mesmo lote (padrão: 15). */
  queueResetGapMinutes?: number;
  /** Quantidade de esfirras por forma (padrão: 15). */
  esfihasPerTray?: number;
  /** Quantidade máxima de formas simultâneas no forno (padrão: 4). */
  ovenTrayCapacity?: number;
  /** Tempo de bancada em minutos para abrir e rechear 1 forma (padrão: 17). */
  trayPrepMinutes?: number;
  /** Quantidade de pessoas montando na bancada (padrão: 1). */
  prepStaffCount?: number;
  /** Tempo de forno por fornada em minutos (padrão: 7). */
  ovenBakeMinutes?: number;
  /** Tempo fixo de embalagem em minutos (padrão: 3). */
  packagingMinutes?: number;
  /** Data operacional ativa do turno no formato YYYY-MM-DD (ou null quando fechado). */
  activeOperationDate?: string | null;
  /** Status atual do turno operacional ('open' | 'closed'). */
  shiftStatus?: 'open' | 'closed';
  /** Timestamp ISO de abertura do turno atual (ou null). */
  shiftOpenedAt?: string | null;
  updatedBy: string;
  updatedAt: string;
}

/** Dados de entrada para atualização das configurações da loja. */
export interface StoreSettingsInput {
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
  storeAddress?: string;
  basePrepMinutes?: number;
  kitchenCapacityPerMin?: number;
  defaultDeliveryMinutes?: number;
  queueResetGapMinutes?: number;
  esfihasPerTray?: number;
  ovenTrayCapacity?: number;
  trayPrepMinutes?: number;
  prepStaffCount?: number;
  ovenBakeMinutes?: number;
  packagingMinutes?: number;
}

