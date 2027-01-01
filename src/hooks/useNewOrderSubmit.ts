import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Ingredient, Product } from '@/src/types/catalog';
import type { CustomerRecord } from '@/src/types/customer';
import type { Order, OrderDraft, OrderDraftTab } from '@/src/types/order';
import type { PackagingBreakdownItem, PackagingRule } from '@/src/types/packaging';
import { formatCreditLookupError } from '@/src/utils/orderSubmitError';
import { calculateOrderPackaging } from '@/src/utils/packagingMath';

interface UseNewOrderSubmitParams {
  activeTab: OrderDraftTab | null; draft: OrderDraft; deliveryFeeCents: number; printOnSave: boolean; isModalOpen: boolean;
  isShiftOpen?: boolean; activeOperationDate?: string;
  products?: Product[]; ingredients?: Ingredient[]; packagingRules?: PackagingRule[];
  phoneInputRef: RefObject<HTMLInputElement | null>; zoneFocusRef: RefObject<(() => void) | null>;
  validateCurrentDraft: () => string | null;
  updateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  setError: (message: string | null) => void; closeTab: (tabId: string) => void;
  submitOrder: (options?: { customerNameOverride?: string; operationDate?: string; packagingCostCents?: number; packagingBreakdown?: PackagingBreakdownItem[] }) => Promise<Order | null>;
  onGetCustomerRecordByPhone?: (phone: string) => Promise<CustomerRecord | null>;
  onOrderCreated: (order: Order, shouldPrint: boolean) => void; onSuccessMessage: (message: string | null) => void;
}

/** Gerencia trava de turno, confirmação de venda a prazo/taxa zero, atalho Ctrl+Enter e envio do pedido. */
export function useNewOrderSubmit(params: UseNewOrderSubmitParams) {
  const {
    activeTab, draft, deliveryFeeCents, printOnSave, isModalOpen, isShiftOpen = true, activeOperationDate, products = [], ingredients = [], packagingRules = [],
    phoneInputRef, zoneFocusRef, validateCurrentDraft, updateField, setError, closeTab, submitOrder,
    onGetCustomerRecordByPhone, onOrderCreated, onSuccessMessage,
  } = params;
  const [zeroFeeConfirmOpen, setZeroFeeConfirmOpen] = useState(false);
  const [creditConfirmOpen, setCreditConfirmOpen] = useState(false);
  const creditOverrideRef = useRef<string | undefined>(undefined);
  const editingOrder = activeTab?.editingOrder;
  const hasActiveTab = activeTab !== null;

  const handleSubmit = async (skipZeroFeeCheck = false, skipCreditConfirm = false) => {
    onSuccessMessage(null);
    if (!editingOrder && !isShiftOpen) {
      setError('Serviço fechado. Aguarde o administrador abrir o turno do dia.');
      return;
    }
    const validationError = validateCurrentDraft();
    if (validationError) { setError(validationError); return; }

    let customerNameOverride: string | undefined = skipCreditConfirm ? creditOverrideRef.current : undefined;
    if (!skipCreditConfirm) creditOverrideRef.current = undefined;
    if (draft.paymentMethod === 'a_prazo' && onGetCustomerRecordByPhone && !skipCreditConfirm) {
      try {
        const record = await onGetCustomerRecordByPhone(draft.customerPhone);
        const registeredName = record?.name.trim() ?? '';
        if (record && registeredName) {
          customerNameOverride = registeredName;
          creditOverrideRef.current = registeredName;
          if (draft.customerName !== registeredName) updateField('customerName', registeredName);
        } else {
          setCreditConfirmOpen(true);
          return;
        }
      } catch (err) {
        setError(formatCreditLookupError(err));
        return;
      }
    }

    const shouldConfirmZeroFee = !skipZeroFeeCheck && draft.fulfillmentType === 'delivery' && draft.items.length > 0 && deliveryFeeCents === 0;
    if (shouldConfirmZeroFee) { setZeroFeeConfirmOpen(true); return; }

    const wasEditing = Boolean(editingOrder);
    const pkg = packagingRules.length > 0 ? calculateOrderPackaging(draft.items, packagingRules, new Map(ingredients.map((i) => [i.id, i])), new Map(products.map((p) => [p.id, p]))) : null;
    const submitOpts = {
      ...(customerNameOverride ? { customerNameOverride } : {}), ...(activeOperationDate ? { operationDate: activeOperationDate } : {}),
      ...(pkg ? { packagingCostCents: pkg.totalPackagingCostCents, packagingBreakdown: pkg.breakdown } : {}),
    };
    const saved = await submitOrder(Object.keys(submitOpts).length > 0 ? submitOpts : undefined);
    creditOverrideRef.current = undefined;
    if (!saved) return;
    onSuccessMessage(wasEditing ? `Pedido #${saved.orderNumber} atualizado com sucesso.` : `Pedido #${saved.orderNumber} registrado com sucesso.`);
    onOrderCreated(saved, printOnSave);
  };

  const handleCancelZeroFee = () => { setZeroFeeConfirmOpen(false); window.setTimeout(() => zoneFocusRef.current?.(), 0); };
  const handleConfirmZeroFee = () => { setZeroFeeConfirmOpen(false); void handleSubmit(true, true); };
  const handleCancelCreditConfirm = () => { setCreditConfirmOpen(false); window.setTimeout(() => { phoneInputRef.current?.focus(); phoneInputRef.current?.select(); }, 0); };
  const handleConfirmCreditCustomer = () => { setCreditConfirmOpen(false); void handleSubmit(false, true); };
  const handleCancelEdit = () => { if (!activeTab || !editingOrder) return; closeTab(activeTab.id); onSuccessMessage(`Edição do pedido #${editingOrder.orderNumber} cancelada.`); };

  const handleSubmitRef = useRef(handleSubmit);
  handleSubmitRef.current = handleSubmit;

  useEffect(() => {
    if (!hasActiveTab || isModalOpen || zeroFeeConfirmOpen || creditConfirmOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        void handleSubmitRef.current(false, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasActiveTab, isModalOpen, zeroFeeConfirmOpen, creditConfirmOpen]);

  return {
    zeroFeeConfirmOpen, creditConfirmOpen, handleSubmit,
    handleCancelZeroFee, handleConfirmZeroFee,
    handleCancelCreditConfirm, handleConfirmCreditCustomer, handleCancelEdit,
  };
}
