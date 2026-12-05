import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { checkPhone } from './phone'
import { pool } from '@/lib/db'
import { mailEnabled, sendResetMail, sendVerifyMail } from '@/lib/mail'
import { getMailSettings } from '@/lib/mail-settings'
import { SIGNUP_CLOSED_MESSAGE, isSignupClosed } from '@/lib/signup-gate'

/** Accounts created from this moment on must confirm their e-mail; older members keep signing in as before. */
export const MAIL_VERIFY_SINCE = new Date('2026-12-05T00:39:00Z')
const RESEND_GAP_MS = 60_000
const lastResend = new Map<string, number>()

async function requireVerifiedIfNew(email: string) {
  const { rows } = await pool
    .query<{ verified: boolean; created: Date }>(
      `SELECT "emailVerified" AS verified, "createdAt" AS created FROM "user" WHERE lower(email) = $1 LIMIT 1`,
      [email],
    )
    .catch(() => ({ rows: [] as { verified: boolean; created: Date }[] }))
  const row = rows[0]
  if (!row || row.verified || new Date(row.created) < MAIL_VERIFY_SINCE) return
  if (!(await getMailSettings()).verifyRequired) return
  const now = Date.now()
  if (now - (lastResend.get(email) ?? 0) > RESEND_GAP_MS) {
    lastResend.set(email, now)
    await auth.api
      .sendVerificationEmail({ body: { email, callbackURL: '/hesap-onaylandi' } })
      .catch((e) => console.error('[auth] onay maili gönderilemedi', e))
  }
  throw new APIError('FORBIDDEN', {
    code: 'EMAIL_NOT_VERIFIED',
    message: 'E-postan henüz onaylanmamış. Onay bağlantısını gönderdik, gelen kutunu kontrol et.',
  })
}

export const auth = betterAuth({
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL),
  emailAndPassword: {
    enabled: true,
    autoSignIn: !mailEnabled,
    // Enforced per account in the sign-in hook: members who joined before mail existed have no verified address.
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendResetMail(user.email, url, user.name, 60)
    },
  },
  emailVerification: {
    sendOnSignUp: mailEnabled,
    sendOnSignIn: false,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      if (!(await getMailSettings()).verifyRequired) return
      lastResend.set(user.email.toLowerCase(), Date.now())
      await sendVerifyMail(user.email, user.name, url, 60)
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/sign-in/email') {
        const email = String(ctx.body?.email ?? '').trim().toLowerCase()
        if (!email) return
        const { rows: bans } = await pool
          .query(
            `SELECT b.until, b.kind FROM member_bans b JOIN "user" u ON u.id = b.user_id
             WHERE lower(u.email) = $1 AND (b.until IS NULL OR b.until > now())
             ORDER BY b.until DESC NULLS FIRST LIMIT 1`,
            [email],
          )
          .catch(() => ({ rows: [] as { until: string | null; kind: string | null }[] }))
        const ban = bans[0]
        if (ban) {
          const label = ban.kind === 'ban' ? 'Hesabın kalıcı olarak kapatıldı.' : 'Hesabın dondurulmuş.'
          const until = ban.until
            ? ` Bitiş: ${new Date(ban.until).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })}`
            : ''
          throw new APIError('FORBIDDEN', { message: `${label}${until}` })
        }
        if (mailEnabled) await requireVerifiedIfNew(email)
        return
      }
      if (ctx.path !== '/sign-up/email') return
      if (await isSignupClosed()) throw new APIError('FORBIDDEN', { message: SIGNUP_CLOSED_MESSAGE })
      const name = String(ctx.body?.name ?? '').normalize('NFC').trim()
      if (name.length < 3 || name.includes('@')) {
        throw new APIError('BAD_REQUEST', { message: 'Kullanıcı adı en az 3 karakter olmalı ve @ içermemeli.' })
      }
      const { rows } = await pool.query('SELECT 1 FROM "user" WHERE lower(trim(name)) = lower($1) LIMIT 1', [name])
      if (rows.length) {
        throw new APIError('BAD_REQUEST', { message: 'Bu kullanıcı adı alınmış, başka bir tane dene.' })
      }
      const phone = checkPhone(ctx.body?.phone)
      if (!phone.ok) throw new APIError('BAD_REQUEST', { message: phone.message })
      const body: Record<string, unknown> = { ...ctx.body, name }
      if (phone.phone) body.phone = phone.phone
      else delete body.phone
      return { context: { ...ctx, body } }
    }),
    // One active device per member: a fresh login revokes every other session.
    after: createAuthMiddleware(async (ctx) => {
      const fresh = ctx.context.newSession
      if (!fresh) return
      await pool
        .query('DELETE FROM "session" WHERE "userId" = $1 AND id <> $2', [fresh.user.id, fresh.session.id])
        .catch(() => {})
    }),
  },
  user: {
    changeEmail: { enabled: true, updateEmailWithoutVerification: true },
    additionalFields: {
      phone: { type: 'string', required: false, input: true },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customRules: {
      '/sign-in/email': { window: 60, max: 10 },
      '/sign-up/email': { window: 60, max: 3 },
      '/request-password-reset': { window: 60, max: 3 },
      '/send-verification-email': { window: 60, max: 3 },
    },
  },
  trustedOrigins: [
    ...(process.env.NODE_ENV === 'development'
      ? [
          'http://localhost:3000',
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
        ]
      : []),
    ...(process.env.NODE_ENV === 'production'
      ? [
          'https://alkanka.com',
          'https://www.alkanka.com',
          ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
          ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`] : []),
        ]
      : []),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          // Required by the cross-site v0 preview iframe. Without these
          // attributes, login succeeds but the next request appears signed out.
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
