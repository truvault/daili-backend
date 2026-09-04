export interface WhatsAppLink {
  url?: string
  error?: string
}

/**
 * Build a wa.me deep link from a Nigerian phone number.
 * Normalizes: strips non-digits, converts a leading 0 to 234.
 */
export function buildWhatsAppLink(phone: string, message?: string): WhatsAppLink {
  const digits = phone.replace(/\D/g, '')
  if (!digits) return { error: 'No phone number saved for this customer' }

  let intl = digits
  if (intl.startsWith('0')) intl = '234' + intl.slice(1)
  else if (intl.startsWith('234')) intl = '234' + intl.slice(3)

  if (intl.length < 7 || intl.length > 15) return { error: 'Invalid phone number' }

  const url = message
    ? `https://wa.me/${intl}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${intl}`

  return { url }
}
