import { useEffect, useRef, useState } from 'react';
import type { CustomerLookupResult, CustomerRecord } from '@/src/types/customer';
import type { OrderDraft } from '@/src/types/order';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';

export type CreditLookupState = 'idle' | 'checking' | 'found' | 'not_found';

interface UseCustomerLookupParams {
  draft: OrderDraft;
  onUpdateField: <K extends keyof OrderDraft>(field: K, value: OrderDraft[K]) => void;
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onGetCustomerRecordByPhone?: (phone: string) => Promise<CustomerRecord | null>;
  onApplyCustomerOrder?: (match: CustomerLookupResult) => void;
}

/** Gerencia busca automática por telefone, sugestões de autopreenchimento e trava de nome em vendas a prazo. */
export function useCustomerLookup({
  draft, onUpdateField, onLookupCustomerByPhone, onGetCustomerRecordByPhone, onApplyCustomerOrder,
}: UseCustomerLookupParams) {
  const [customerMatch, setCustomerMatch] = useState<CustomerLookupResult | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = useState<string | null>(null);
  const [creditLookupState, setCreditLookupState] = useState<CreditLookupState>('idle');
  const [registeredCreditCustomer, setRegisteredCreditCustomer] = useState<CustomerRecord | null>(null);
  const lookupTimerRef = useRef<number | null>(null);
  const creditTimerRef = useRef<number | null>(null);
  const lookupSeqRef = useRef(0);
  const creditSeqRef = useRef(0);
  const lastAppliedPhoneRef = useRef<string | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const isCreditPayment = draft.paymentMethod === 'a_prazo';
  const phoneDigits = normalizePhoneDigits(draft.customerPhone);
  const isCreditNameLocked = Boolean(isCreditPayment && registeredCreditCustomer?.phoneKey === phoneDigits && registeredCreditCustomer.name.trim());

  useEffect(() => () => {
    if (lookupTimerRef.current !== null) window.clearTimeout(lookupTimerRef.current);
    if (creditTimerRef.current !== null) window.clearTimeout(creditTimerRef.current);
  }, []);

  useEffect(() => {
    if (creditTimerRef.current !== null) { window.clearTimeout(creditTimerRef.current); creditTimerRef.current = null; }
    if (!isCreditPayment || !onGetCustomerRecordByPhone || phoneDigits.length < 8 || phoneDigits.length > 15) {
      creditSeqRef.current += 1;
      setRegisteredCreditCustomer(null);
      setCreditLookupState('idle');
      return;
    }

    const seq = ++creditSeqRef.current;
    setCreditLookupState('checking');
    setRegisteredCreditCustomer((prev) => (prev?.phoneKey === phoneDigits ? prev : null));

    const runCheck = async () => {
      try {
        const record = await onGetCustomerRecordByPhone(draftRef.current.customerPhone);
        if (seq !== creditSeqRef.current) return;
        const registeredName = record?.name.trim() ?? '';
        if (!record || !registeredName) { setRegisteredCreditCustomer(null); setCreditLookupState('not_found'); return; }
        setRegisteredCreditCustomer(record);
        setCreditLookupState('found');
        const current = draftRef.current;
        if (current.customerName !== registeredName) onUpdateField('customerName', registeredName);
        if (!current.address.street.trim() && record.address.street.trim() && onApplyCustomerOrder && lastAppliedPhoneRef.current !== phoneDigits) {
          lastAppliedPhoneRef.current = phoneDigits;
          onApplyCustomerOrder({ customerPhone: record.phone, customerName: registeredName, address: record.address, deliveryFeeCents: record.deliveryFeeCents, deliveryNotes: record.deliveryNotes, source: 'customer' });
          setCustomerMatch(null);
        }
      } catch {
        if (seq === creditSeqRef.current) { setRegisteredCreditCustomer(null); setCreditLookupState('idle'); }
      }
    };

    creditTimerRef.current = window.setTimeout(() => { void runCheck(); }, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCreditPayment, phoneDigits]);

  const handlePhoneChange = (value: string) => {
    onUpdateField('customerPhone', value);
    setAutoFilledNotice(null);
    if (lookupTimerRef.current !== null) { window.clearTimeout(lookupTimerRef.current); lookupTimerRef.current = null; }
    const digits = normalizePhoneDigits(value);
    if (!onLookupCustomerByPhone || !onApplyCustomerOrder || digits.length < 8) {
      setCustomerMatch(null);
      if (digits.length < 8) lastAppliedPhoneRef.current = null;
      return;
    }
    const seq = ++lookupSeqRef.current;
    lookupTimerRef.current = window.setTimeout(async () => {
      try {
        const match = await onLookupCustomerByPhone(value);
        if (seq !== lookupSeqRef.current || !match) { if (seq === lookupSeqRef.current) setCustomerMatch(null); return; }
        const current = draftRef.current;
        if (!current.customerName.trim() && !current.address.street.trim() && lastAppliedPhoneRef.current !== digits) {
          lastAppliedPhoneRef.current = digits;
          onApplyCustomerOrder(match);
          setCustomerMatch(null);
          setAutoFilledNotice(`Dados preenchidos do último pedido de ${match.customerName || 'cliente'}.`);
        } else if (lastAppliedPhoneRef.current !== digits && !(current.paymentMethod === 'a_prazo' && match.source === 'customer')) {
          setCustomerMatch(match);
        }
      } catch {
        if (seq === lookupSeqRef.current) setCustomerMatch(null);
      }
    }, 350);
  };

  const acceptCustomerMatch = () => {
    if (!customerMatch || !onApplyCustomerOrder) return;
    lastAppliedPhoneRef.current = normalizePhoneDigits(draft.customerPhone);
    onApplyCustomerOrder(customerMatch);
    setAutoFilledNotice(`Dados preenchidos do último pedido de ${customerMatch.customerName || 'cliente'}.`);
    setCustomerMatch(null);
  };

  return {
    isCreditPayment, isCreditNameLocked, creditLookupState, registeredCreditCustomer,
    customerMatch, autoFilledNotice, handlePhoneChange, acceptCustomerMatch, dismissCustomerMatch: () => setCustomerMatch(null),
  };
}
