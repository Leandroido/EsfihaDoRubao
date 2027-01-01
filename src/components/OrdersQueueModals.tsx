import { CloseShiftConfirmModal } from '@/src/components/CloseShiftConfirmModal';
import { DailyStaffModal } from '@/src/components/DailyStaffModal';
import { DeleteOrderConfirmModal } from '@/src/components/DeleteOrderConfirmModal';
import { OpenShiftModal } from '@/src/components/OpenShiftModal';
import { ReopenCreditConfirmModal } from '@/src/components/ReopenCreditConfirmModal';
import { SelectMotoboyModal } from '@/src/components/SelectMotoboyModal';
import type { Order } from '@/src/types/order';
import type { DailyProfitSummary, DailyStaffEntry, DailyStaffInput, StaffMember } from '@/src/types/staff';

interface OrdersQueueModalsProps {
  ownerId: string; isAdmin: boolean; dateIso: string; openOrdersCount: number;
  staffModalOpen: boolean; openShiftModalOpen: boolean; closeShiftOpen: boolean;
  closingShift: boolean; closeShiftError: string | null;
  staffMembers: StaffMember[]; staffMembersError: string | null;
  dailyStaffEntries: DailyStaffEntry[]; dailyStaffLoading: boolean; dailyStaffError: string | null;
  profitSummary: DailyProfitSummary;
  pendingPick: { order: Order; options: DailyStaffEntry[]; mode: 'dispatch' | 'assign' } | null;
  pendingDeleteOrder: Order | null; deleting: boolean;
  pendingReopenCredit: Order | null; reopening: boolean;
  onAddStaff: (input: DailyStaffInput) => Promise<string | null>;
  onEditStaff: (id: string, patch: Pick<DailyStaffInput, 'staffName' | 'staffRole' | 'dailyRateCents' | 'notes'> & { active?: boolean }) => Promise<string | null>;
  onToggleStaffActive?: (id: string, active: boolean) => Promise<string | null>;
  onRemoveStaff: (id: string) => void;
  onCopyPreviousStaff: () => Promise<{ copiedCount: number; sourceDate?: string; error?: string }>;
  onOpenShiftConfirm: (dateStr: string) => Promise<string | null>;
  onCloseShiftConfirm: () => void;
  onCloseStaffModal: () => void; onCloseOpenShiftModal: () => void; onCloseCloseShiftModal: () => void;
  onConfirmMotoboy: (entry: DailyStaffEntry | null) => void; onCancelMotoboy: () => void;
  onCancelDelete: () => void; onConfirmDelete: () => void;
  onCancelReopen: () => void; onConfirmReopen: () => void;
}

/** Agrupa os modais operacionais da Fila do Dia (equipe, abertura/fechamento de turno, motoboy e confirmações). */
export function OrdersQueueModals(p: OrdersQueueModalsProps) {
  return (
    <>
      {p.isAdmin && (
        <>
          <DailyStaffModal
            open={p.staffModalOpen} dateIso={p.dateIso} staffMembers={p.staffMembers}
            entries={p.dailyStaffEntries} loading={p.dailyStaffLoading} error={p.dailyStaffError ?? p.staffMembersError}
            profitSummary={p.profitSummary} onAdd={p.onAddStaff} onEdit={p.onEditStaff}
            onToggleActive={p.onToggleStaffActive} onRemove={p.onRemoveStaff}
            onCopyPrevious={p.onCopyPreviousStaff} onClose={p.onCloseStaffModal}
          />
          <OpenShiftModal
            open={p.openShiftModalOpen} ownerId={p.ownerId} staffMembers={p.staffMembers}
            onOpenShift={p.onOpenShiftConfirm} onClose={p.onCloseOpenShiftModal}
          />
          <CloseShiftConfirmModal
            open={p.closeShiftOpen} operationDate={p.dateIso} openOrdersCount={p.openOrdersCount}
            closing={p.closingShift} error={p.closeShiftError}
            onCancel={p.onCloseCloseShiftModal} onConfirm={p.onCloseShiftConfirm}
          />
        </>
      )}
      <SelectMotoboyModal order={p.pendingPick?.order ?? null} options={p.pendingPick?.options ?? []} mode={p.pendingPick?.mode ?? 'dispatch'} onConfirm={p.onConfirmMotoboy} onCancel={p.onCancelMotoboy} />
      <DeleteOrderConfirmModal order={p.pendingDeleteOrder} deleting={p.deleting} onCancel={p.onCancelDelete} onConfirm={p.onConfirmDelete} />
      <ReopenCreditConfirmModal order={p.pendingReopenCredit} reopening={p.reopening} onCancel={p.onCancelReopen} onConfirm={p.onConfirmReopen} />
    </>
  );
}
