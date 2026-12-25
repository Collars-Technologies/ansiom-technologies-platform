/** "+919876543210" becomes "+91 98765 43210". Other countries are left as they are. */
export function displayPhone(e164: string): string {
  return e164.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
}

/**
 * Quick check before sending. It only catches obvious mistakes, because the API has the full rules.
 * Returns the number to send, or null.
 */
export function readPhone(typed: string): string | null {
  const text = typed.trim();
  const digits = text.replace(/\D/g, "");
  const foreign = text.startsWith("+") && !digits.startsWith("91");
  if (foreign) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  // Removes +91, 0091 and a leading 0, which people often combine.
  const local = digits.replace(/^(00)?91(?=0?\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  return /^[1-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
