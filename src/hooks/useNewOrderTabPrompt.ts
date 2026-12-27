import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CustomerLookupResult } from '@/src/types/customer';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';

interface UseNewOrderTabPromptParams {
  onLookupCustomerByPhone?: (phone: string) => Promise<CustomerLookupResult | null>;
  onConfirm: (customerName: string, customerPhone?: string, matchedCustomer?: CustomerLookupResult | null) => void;
}

/**
 * Gerencia estado de nome/telefone e busca com debounce do cliente ao abrir uma nova aba de pedido.
 */
export function useNewOrderTabPrompt({ onLookupCustomerByPhone, onConfirm }: UseNewOrderTabPromptParams) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerMatch, setCustomerMatch] = useState<CustomerLookupResult | null>(null);
  const lookupTimerRef = useRef<number | null>(null);
  const lookupSeqRef = useRef(0);

  useEffect(() => () => {
    if (lookupTimerRef.current !== null) window.clearTimeout(lookupTimerRef.current);
  }, []);

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (lookupTimerRef.current !== null) {
      window.clearTimeout(lookupTimerRef.current);
      lookupTimerRef.current = null;
    }
    const digits = normalizePhoneDigits(value);
    if (!onLookupCustomerByPhone || digits.length < 8) {
      setCustomerMatch(null);
      return;
    }
    const seq = ++lookupSeqRef.current;
    lookupTimerRef.current = window.setTimeout(async () => {
      try {
        const match = await onLookupCustomerByPhone(value);
        if (seq !== lookupSeqRef.current) return;
        setCustomerMatch(match);
        if (match && match.customerName.trim()) {
          setName((prev) => (prev.trim() ? prev : match.customerName.trim()));
        }
      } catch {
        if (seq === lookupSeqRef.current) setCustomerMatch(null);
      }
    }, 300);
  };

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    const resolvedName = name.trim() || customerMatch?.customerName.trim() || '';
    onConfirm(resolvedName, phone.trim(), customerMatch);
    setName('');
    setPhone('');
    setCustomerMatch(null);
  };

  return { name, setName, phone, customerMatch, handlePhoneChange, handleSubmit };
}
