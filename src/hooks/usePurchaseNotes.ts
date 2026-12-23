import { useCallback, useEffect, useState } from 'react';
import { fetchIngredientPriceHistory, savePurchaseNoteBatch, subscribePurchaseNotes } from '@/src/services/purchaseNoteService';
import type { Ingredient, IngredientPriceHistoryEntry, PurchaseNote, PurchaseNoteInput } from '@/src/types/catalog';
import { validatePurchaseNoteInput } from '@/src/utils/purchaseNoteValidation';

/** Gerencia notas de compra em tempo real e consulta de histórico de preços de ingredientes. */
export function usePurchaseNotes(ownerId: string | undefined, ingredients: Ingredient[]) {
  const [purchaseNotes, setPurchaseNotes] = useState<PurchaseNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [historyEntries, setHistoryEntries] = useState<IngredientPriceHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId) {
      setPurchaseNotes([]);
      setLoadingNotes(false);
      return;
    }
    setLoadingNotes(true);
    const unsub = subscribePurchaseNotes(
      (data) => { setPurchaseNotes(data); setLoadingNotes(false); },
      () => { setNotesError('Erro ao carregar notas de compra.'); setLoadingNotes(false); },
    );
    return () => unsub();
  }, [ownerId]);

  const savePurchaseNote = useCallback(async (input: PurchaseNoteInput): Promise<string | null> => {
    if (!ownerId) return 'Usuário não autenticado.';
    const err = validatePurchaseNoteInput(input);
    if (err) return err;
    try {
      await savePurchaseNoteBatch(ownerId, input, ingredients);
      return null;
    } catch {
      return 'Erro ao salvar nota de compra. Tente novamente.';
    }
  }, [ownerId, ingredients]);

  const loadPriceHistory = useCallback(async (ingredientId: string) => {
    setLoadingHistory(true);
    setHistoryError(null);
    setHistoryEntries([]);
    try {
      const data = await fetchIngredientPriceHistory(ingredientId);
      setHistoryEntries(data);
    } catch {
      setHistoryError('Não foi possível carregar o histórico de preços.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  return {
    purchaseNotes, loadingNotes, notesError,
    savePurchaseNote,
    historyEntries, loadingHistory, historyError, loadPriceHistory,
  };
}
