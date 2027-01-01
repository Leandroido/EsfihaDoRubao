import { useEffect, useState } from 'react';
import {
  closeOperationalShift,
  openOperationalShift,
  saveStoreSettings,
  subscribeStoreSettings,
} from '@/src/services/storeSettingsService';
import type { StoreSettings, StoreSettingsInput } from '@/src/types/settings';
import { isValidOperationDateIso } from '@/src/utils/storeSettingsMapper';
import { validateStoreSettingsInput } from '@/src/utils/validation';

/** Gerencia leitura, atualização e controle de turno operacional nas configurações da loja. */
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

  const openShift = async (dateStr: string): Promise<string | null> => {
    if (!uid) return 'Usuário não autenticado.';
    if (!isValidOperationDateIso(dateStr)) return 'Informe uma data operacional válida (YYYY-MM-DD).';
    try {
      setError(null);
      await openOperationalShift(dateStr, uid);
      return null;
    } catch {
      return 'Erro ao abrir turno operacional. Verifique permissão de administrador.';
    }
  };

  const closeShift = async (): Promise<string | null> => {
    if (!uid) return 'Usuário não autenticado.';
    try {
      setError(null);
      await closeOperationalShift(uid);
      return null;
    } catch {
      return 'Erro ao fechar turno operacional. Verifique permissão de administrador.';
    }
  };

  const shiftStatus = settings?.shiftStatus ?? 'closed';
  const activeOperationDate = settings?.activeOperationDate ?? null;

  return {
    settings,
    shiftStatus,
    activeOperationDate,
    loading,
    error,
    updateSettings,
    openShift,
    closeShift,
  };
}
