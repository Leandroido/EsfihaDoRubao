import { useState } from 'react';
import { closeOperationalShift, openOperationalShift } from '@/src/services/storeSettingsService';
import { isValidOperationDateIso } from '@/src/utils/storeSettingsMapper';

interface UseShiftActionsParams {
  ownerId: string;
  onOpenShift?: (dateStr: string) => Promise<string | null>;
  onCloseShift?: () => Promise<string | null>;
}

/** Controla modais e execução de abertura/encerramento do turno operacional na Fila do Dia. */
export function useShiftActions({ ownerId, onOpenShift, onCloseShift }: UseShiftActionsParams) {
  const [openShiftModalOpen, setOpenShiftModalOpen] = useState(false);
  const [closeShiftOpen, setCloseShiftOpen] = useState(false);
  const [closingShift, setClosingShift] = useState(false);
  const [closeShiftError, setCloseShiftError] = useState<string | null>(null);

  const handleOpenShift = async (dateStr: string): Promise<string | null> => {
    if (onOpenShift) return onOpenShift(dateStr);
    if (!isValidOperationDateIso(dateStr)) return 'Informe uma data operacional válida (YYYY-MM-DD).';
    try {
      await openOperationalShift(dateStr, ownerId);
      return null;
    } catch {
      return 'Erro ao abrir turno operacional. Verifique permissão de administrador.';
    }
  };

  const requestCloseShift = () => {
    setCloseShiftError(null);
    setCloseShiftOpen(true);
  };

  const confirmCloseShift = async () => {
    setClosingShift(true);
    setCloseShiftError(null);
    try {
      const err = onCloseShift ? await onCloseShift() : await closeOperationalShift(ownerId).then(() => null);
      if (err) { setCloseShiftError(err); return; }
      setCloseShiftOpen(false);
    } catch {
      setCloseShiftError('Erro ao encerrar turno operacional. Verifique permissão de administrador.');
    } finally {
      setClosingShift(false);
    }
  };

  return {
    openShiftModalOpen, setOpenShiftModalOpen,
    closeShiftOpen, setCloseShiftOpen,
    closingShift, closeShiftError,
    handleOpenShift, requestCloseShift, confirmCloseShift,
  };
}
