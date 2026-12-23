import { useEffect, useState } from 'react';
import { saveStoreSettings, subscribeStoreSettings } from '@/src/services/storeSettingsService';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { validateStoreSettingsInput } from '@/src/utils/validation';

/** Gerencia leitura e atualização das configurações Pix da loja. */
export function useStoreSettings(uid: string | undefined, enabled: boolean) {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !enabled) {
      setSettings(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeStoreSettings(
      (data) => { setSettings(data); setLoading(false); },
      () => { setError('Erro ao carregar configurações Pix.'); setLoading(false); },
    );
    return () => unsub();
  }, [uid, enabled]);

  const updateSettings = async (input: StoreSettingsInput): Promise<string | null> => {
    if (!uid) return 'Usuário não autenticado.';
    const validationError = validateStoreSettingsInput(input);
    if (validationError) return validationError;
    try {
      setError(null);
      await saveStoreSettings(uid, input);
      return null;
    } catch {
      return 'Erro ao salvar configurações Pix. Verifique permissão de administrador.';
    }
  };

  return { settings, loading, error, updateSettings };
}
