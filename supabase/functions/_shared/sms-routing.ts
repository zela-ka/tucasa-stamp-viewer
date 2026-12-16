export function normalizeSmsPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '255' + digits.slice(1);
  else if (digits.length === 9) digits = '255' + digits;
  return /^255[67]\d{8}$/.test(digits) ? digits : null;
}
export function smsSender(phone: string, defaultSender: string): string {
  return /^255(61|62)/.test(phone) ? 'TUCASAADCOM' : defaultSender;
}
