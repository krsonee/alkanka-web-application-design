// Turkish mobile numbers only: 90 + 5XX + seven digits, twelve digits in total.
export const PHONE_RULE_TEXT = 'Telefon numarası 90 ile başlamalı ve 90 5XX XXX XX XX biçiminde 12 rakam olmalı.'

const REPEATED = /^(\d)\1+$/

export type PhoneCheck = { ok: true; phone: string | null } | { ok: false; message: string }

export function checkPhone(raw: unknown): PhoneCheck {
  const typed = String(raw ?? '').trim()
  if (!typed) return { ok: true, phone: null }
  const digits = typed.replace(/\D/g, '')
  if (!/^905\d{9}$/.test(digits)) return { ok: false, message: PHONE_RULE_TEXT }
  if (REPEATED.test(digits.slice(3))) return { ok: false, message: 'Geçerli bir telefon numarası yaz.' }
  return { ok: true, phone: digits }
}
