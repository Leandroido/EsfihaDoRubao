import type { CustomerLookupResult } from '@/src/types/customer';
import type { OrderDraftTab } from '@/src/types/order';
import { CloseOrderTabModal } from './CloseOrderTabModal';
import { CreditCustomerConfirmModal } from './CreditCustomerConfirmModal';
import { NewOrderTabPrompt } from './NewOrderTabPrompt';
import { ZeroFeeConfirmModal } from './ZeroFeeConfirmModal';

interface NewOrderModalsProps {
  newTabModalOpen: boolean;
  nextSequence: number;
  pendingCloseTab: OrderDraftTab | null;
  creditConfirmOpen: boolean;
  zeroFeeConfirmOpen: boolean;
  customerName: string;
  customerPhone: string;
  neighborhood: string;
  isSelectedZonePending: boolean;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onOpenTab: (customerName: string, customerPhone?: string, matchedCustomer?: CustomerLookupResult | null) => void;
  onCancelNewTab: () => void;
  onCancelCloseTab: () => void;
  onConfirmCloseTab: (tabId: string) => void;
  onCancelCreditConfirm: () => void;
  onConfirmCreditCustomer: () => void;
  onCancelZeroFee: () => void;
  onConfirmZeroFee: () => void;
}

/** Agrupa os modais de confirmação da tela de novo pedido (nova aba, fechamento, a prazo e taxa zero). */
export function NewOrderModals(props: NewOrderModalsProps) {
  return (
    <>
      {props.newTabModalOpen && (
        <NewOrderTabPrompt
          variant="modal"
          nextNumber={props.nextSequence}
          onLookupCustomerByPhone={props.onLookupCustomerByPhone}
          onConfirm={props.onOpenTab}
          onCancel={props.onCancelNewTab}
        />
      )}
      {props.pendingCloseTab && (
        <CloseOrderTabModal
          tab={props.pendingCloseTab}
          onCancel={props.onCancelCloseTab}
          onConfirm={props.onConfirmCloseTab}
        />
      )}
      <CreditCustomerConfirmModal
        open={props.creditConfirmOpen}
        customerName={props.customerName}
        customerPhone={props.customerPhone}
        onCancel={props.onCancelCreditConfirm}
        onConfirm={props.onConfirmCreditCustomer}
      />
      <ZeroFeeConfirmModal
        open={props.zeroFeeConfirmOpen}
        neighborhood={props.neighborhood}
        isPendingZone={props.isSelectedZonePending}
        onCancel={props.onCancelZeroFee}
        onConfirm={props.onConfirmZeroFee}
      />
    </>
  );
}
