import { useEffect, useState, type FormEvent } from 'react';
import type { CustomerFormInput, CustomerRecord } from '@/src/types/customer';
import { formatCentsToInput, parseReaisToCents } from '@/src/utils/currency';
import { normalizePhoneDigits } from '@/src/utils/customerLookup';

export interface CustomerFormFields {
  phone: string;
  name: string;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  feeText: string;
  deliveryNotes: string;
}

function buildInitialFields(customer: CustomerRecord | null): CustomerFormFields {
  return {
    phone: customer?.phone ?? '',
    name: customer?.name ?? '',
    street: customer?.address.street ?? '',
    number: customer?.address.number ?? '',
    neighborhood: customer?.address.neighborhood ?? '',
    complement: customer?.address.complement ?? '',
    feeText: customer && customer.deliveryFeeCents > 0 ? formatCentsToInput(customer.deliveryFeeCents) : '',
    deliveryNotes: customer?.deliveryNotes ?? '',
  };
}

interface UseCustomerFormParams {
  open: boolean;
  editingCustomer: CustomerRecord | null;
  onSave: (input: CustomerFormInput, editingPhoneKey?: string) => Promise<string | null>;
  onClose: () => void;
}

/** Gerencia estado, validação e envio do formulário de criação/edição de cliente. */
export function useCustomerForm({ open, editingCustomer, onSave, onClose }: UseCustomerFormParams) {
  const [fields, setFields] = useState<CustomerFormFields>(() => buildInitialFields(editingCustomer));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFields(buildInitialFields(editingCustomer));
    setError(null);
  }, [open, editingCustomer]);

  const updateField = <K extends keyof CustomerFormFields>(key: K, value: CustomerFormFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    const digits = editingCustomer?.phoneKey ?? normalizePhoneDigits(fields.phone);
    if (digits.length < 8 || digits.length > 15) {
      setError('Informe um telefone válido com 8 a 15 dígitos.');
      return;
    }
    const cleanName = fields.name.trim();
    if (!cleanName) {
      setError('Informe o nome do cliente.');
      return;
    }
    const parsedFee = fields.feeText.trim() ? parseReaisToCents(fields.feeText) : 0;
    if (parsedFee === null || parsedFee < 0) {
      setError('Informe uma taxa de entrega válida.');
      return;
    }

    setSaving(true);
    setError(null);
    const result = await onSave(
      {
        phone: fields.phone.trim() || digits,
        name: cleanName,
        address: {
          street: fields.street.trim(),
          number: fields.number.trim(),
          neighborhood: fields.neighborhood.trim(),
          complement: fields.complement.trim(),
          ...(editingCustomer?.address.cep ? { cep: editingCustomer.address.cep } : {}),
          ...(editingCustomer?.address.city ? { city: editingCustomer.address.city } : {}),
          ...(editingCustomer?.address.state ? { state: editingCustomer.address.state } : {}),
        },
        deliveryFeeCents: parsedFee,
        deliveryNotes: fields.deliveryNotes.trim(),
      },
      editingCustomer?.phoneKey,
    );
    setSaving(false);
    if (result) {
      setError(result);
      return;
    }
    onClose();
  };

  return { fields, error, saving, updateField, handleSubmit };
}
