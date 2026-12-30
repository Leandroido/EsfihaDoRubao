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
}

