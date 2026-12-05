'use server'

import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { mailEnabled } from '@/lib/mail'

const MAX_ACCOUNTS = 5
const RESEND_GAP_SECONDS = 60

export type ResetByNameResult = { ok: true } | { ok: false; message: string }

async function accountsFor(identifier: string) {
  const value = identifier.normalize('NFC').trim()
  const query = value.includes('@')
    ? pool.query<{ id: string; email: string }>(`SELECT id, email FROM "user" WHERE lower(email) = lower($1) LIMIT 1`, [value])
    : pool.query<{ id: string; email: string }>(
        `SELECT id, email FROM "user" WHERE lower(trim(name)) = lower($1) ORDER BY "createdAt" ASC LIMIT ${MAX_ACCOUNTS}`,
        [value],
      )
  return (await query).rows
}

async function sentRecently(userId: string) {
  const { rows } = await pool
    .query(
      `SELECT 1 FROM verification
        WHERE value = $1 AND identifier LIKE 'reset-password:%'
          AND "createdAt" > now() - make_interval(secs => $2) LIMIT 1`,
      [userId, RESEND_GAP_SECONDS],
    )
    .catch(() => ({ rows: [] as unknown[] }))
  return rows.length > 0
}

/**
 * "Şifremi unuttum": the member types a username (or e-mail) and the link goes to
 * the address saved on that account. The answer is the same whether or not the
 * account exists, so the form cannot be used to find out who is registered.
 */
export async function resetByName(identifier: string): Promise<ResetByNameResult> {
  const value = typeof identifier === 'string' ? identifier.trim().slice(0, 200) : ''
  if (value.length < 3) return { ok: false, message: 'Kullanıcı adını yaz kanka.' }
  if (!mailEnabled) return { ok: false, message: 'E-posta ile sıfırlama şu an kapalı.' }

  const head = await headers()
  const host = head.get('x-forwarded-host') ?? head.get('host')
  const proto = head.get('x-forwarded-proto') ?? 'https'
  const redirectTo = host ? `${proto}://${host}/sifre-sifirla` : '/sifre-sifirla'

  try {
    for (const account of await accountsFor(value)) {
      if (!account.email || (await sentRecently(account.id))) continue
      await auth.api.requestPasswordReset({ body: { email: account.email, redirectTo }, headers: head })
    }
  } catch (e) {
    console.error('[reset-by-name] gönderilemedi', e)
    return { ok: false, message: 'Şu an e-posta gönderemedik, birkaç dakika sonra tekrar dene.' }
  }
  return { ok: true }
}
