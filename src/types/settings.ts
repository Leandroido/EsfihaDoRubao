/** Configurações editáveis da loja (dados da conta Pix para Copia e Cola). */
export interface StoreSettings {
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
  updatedBy: string;
  updatedAt: string;
}

/** Dados de entrada para atualização das configurações Pix. */
export interface StoreSettingsInput {
  pixKey: string;
  pixMerchantName: string;
  pixMerchantCity: string;
}
