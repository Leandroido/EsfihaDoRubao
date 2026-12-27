function isValidCpfDigits(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const calcDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };
  return calcDigit(9) === Number(digits[9]) && calcDigit(10) === Number(digits[10]);
}

/** Identifica automaticamente o tipo da chave Pix cadastrada (CPF, CNPJ, Telefone, E-mail ou Chave aleatória). */
export function detectPixKeyType(pixKey: string): string | null {
  const raw = pixKey.trim();
  if (!raw) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return 'E-mail';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw)) return 'Chave aleatória';
  if (!/^[0-9.\-/\s()+]+$/.test(raw)) return null;

  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+') && digits.length >= 12 && digits.length <= 15) return 'Telefone';
  if (digits.length === 14) return 'CNPJ';
  if (digits.length === 10) return 'Telefone';
  if (digits.length === 11) {
    if (/[()]/.test(raw)) return 'Telefone';
    if (/[.-]/.test(raw)) return 'CPF';
    if (isValidCpfDigits(digits)) return 'CPF';
    if (/^[1-9]{2}9\d{8}$/.test(digits)) return 'Telefone';
    return 'CPF';
  }
  return null;
}
