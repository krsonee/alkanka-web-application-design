import 'server-only'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { rows, sql } from '@/lib/db'
import { decryptSecret, encryptSecret } from '@/lib/totp'
import {
  OFFICIAL_PLATFORMS,
  officialRedirectPath,
  type OfficialPlatform,
  type OfficialView,
} from '@/lib/social-official-shared'

const STATE_MINUTES = 10
const REFRESH_EARLY_MS = 5 * 60_000

type Row = {
  platform: OfficialPlatform
  client_id: string | null
  client_secret_enc: string | null
  access_enc: string | null
  refresh_enc: string | null
  expires_at: string | null
  account_id: string | null
  account_name: string | null
  connected_at: string | null
  oauth_state: string | null
  oauth_verifier_enc: string | null
  oauth_at: string | null
  last_error: string | null
}

let ready: Promise<void> | null = null
function ensure() {
  ready ??= rows(sql`
    CREATE TABLE IF NOT EXISTS social_official (
      platform text PRIMARY KEY,
      client_id text,
      client_secret_enc text,
      access_enc text,
      refresh_enc text,
      expires_at timestamptz,
      account_id text,
      account_name text,
      connected_at timestamptz,
      connected_by text,
      oauth_state text,
      oauth_verifier_enc text,
      oauth_at timestamptz,
      last_error text,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `).then(
    () => undefined,
    (e) => {
      ready = null
      throw e
    },
  )
  return ready
}

async function load(platform: OfficialPlatform): Promise<Row | null> {
  await ensure()
  const [row] = await rows<Row>(sql`SELECT * FROM social_official WHERE platform = ${platform}`)
  return row ?? null
}

const hint = (id: string) => (id.length <= 8 ? '••••' : `${id.slice(0, 4)}…${id.slice(-4)}`)

export async function listOfficial(): Promise<OfficialView[]> {
  await ensure()
  const found = await rows<Row>(sql`SELECT * FROM social_official`)
  return OFFICIAL_PLATFORMS.map((platform) => {
    const row = found.find((r) => r.platform === platform)
    const connected = Boolean(row?.access_enc && row.account_id)
    return {
      platform,
      hasApp: Boolean(row?.client_id && row.client_secret_enc),
      clientIdHint: row?.client_id ? hint(row.client_id) : null,
      account: connected ? { id: row!.account_id!, name: row!.account_name ?? row!.account_id! } : null,
      connectedAt: connected ? row!.connected_at : null,
      expiresAt: connected ? row!.expires_at : null,
      lastError: row?.last_error ?? null,
    }
  })
}

export async function saveOfficialApp(platform: OfficialPlatform, clientId: string, clientSecret: string) {
  const id = clientId.trim()
  const secret = clientSecret.trim()
  if (!id || id.length > 300 || /\s/.test(id)) throw new Error('Uygulama kimliğini kontrol et.')
  if (secret.length > 500 || /\s/.test(secret)) throw new Error('Gizli anahtarı kontrol et.')
  const row = await load(platform)
  if (!secret && !row?.client_secret_enc) throw new Error('Gizli anahtarı gir.')
  const changedApp = Boolean(row?.client_id && row.client_id !== id)
  const secretEnc = secret ? encryptSecret(secret) : row!.client_secret_enc
  await rows(sql`
    INSERT INTO social_official (platform, client_id, client_secret_enc, updated_at)
    VALUES (${platform}, ${id}, ${secretEnc}, now())
    ON CONFLICT (platform) DO UPDATE SET
      client_id = EXCLUDED.client_id,
      client_secret_enc = EXCLUDED.client_secret_enc,
      last_error = NULL,
      updated_at = now()
  `)
  // A token issued to another app cannot be refreshed with the new keys.
  if (changedApp) await disconnectOfficial(platform)
}

export async function disconnectOfficial(platform: OfficialPlatform) {
  await ensure()
  await rows(sql`
    UPDATE social_official SET access_enc = NULL, refresh_enc = NULL, expires_at = NULL,
      account_id = NULL, account_name = NULL, connected_at = NULL, connected_by = NULL,
      oauth_state = NULL, oauth_verifier_enc = NULL, oauth_at = NULL, updated_at = now()
    WHERE platform = ${platform}
  `)
}

export const officialRedirectUri = (origin: string, platform: OfficialPlatform) =>
  `${origin.replace(/\/$/, '')}${officialRedirectPath(platform)}`

function appOf(row: Row | null) {
  if (!row?.client_id || !row.client_secret_enc) throw new Error('Önce uygulama kimliğini ve gizli anahtarı kaydet.')
  return { id: row.client_id, secret: decryptSecret(row.client_secret_enc) }
}

const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
].join(' ')
const INSTAGRAM_SCOPES = [
  'instagram_business_basic',
  'instagram_business_content_publish',
  'instagram_business_manage_comments',
  'instagram_business_manage_insights',
].join(',')
const X_SCOPES = 'tweet.read tweet.write users.read media.write offline.access'

export async function startConnect(platform: OfficialPlatform, origin: string) {
  const app = appOf(await load(platform))
  const state = randomBytes(24).toString('base64url')
  const verifier = randomBytes(48).toString('base64url')
  await rows(sql`
    UPDATE social_official SET oauth_state = ${state}, oauth_verifier_enc = ${encryptSecret(verifier)},
      oauth_at = now(), updated_at = now()
    WHERE platform = ${platform}
  `)
  const redirect = officialRedirectUri(origin, platform)
  if (platform === 'instagram') {
    const q = new URLSearchParams({ client_id: app.id, redirect_uri: redirect, response_type: 'code', scope: INSTAGRAM_SCOPES, state })
    return `https://www.instagram.com/oauth/authorize?${q}`
  }
  if (platform === 'youtube') {
    const q = new URLSearchParams({
      client_id: app.id,
      redirect_uri: redirect,
      response_type: 'code',
      scope: YOUTUBE_SCOPES,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    })
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
  }
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: app.id,
    redirect_uri: redirect,
    scope: X_SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })
  return `https://x.com/i/oauth2/authorize?${q}`
}

type Json = Record<string, unknown>

function providerError(body: Json, status: number) {
  const nested = body.error && typeof body.error === 'object' ? (body.error as Json).message : null
  const text = [body.error_message, body.error_description, nested, body.detail, body.error]
    .find((v) => typeof v === 'string' && v.trim()) as string | undefined
  return `${text ?? 'Bilinmeyen hata'} (${status})`.slice(0, 300)
}

async function call(url: string, init: RequestInit = {}): Promise<Json> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), cache: 'no-store' })
  const body = (await res.json().catch(() => ({}))) as Json
  if (!res.ok) throw new Error(providerError(body, res.status))
  return body
}

const form = (values: Record<string, string>) => ({
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(values),
})

const basic = (id: string, secret: string) => `Basic ${Buffer.from(`${encodeURIComponent(id)}:${encodeURIComponent(secret)}`).toString('base64')}`

type Tokens = { access: string; refresh: string | null; expiresIn: number | null; accountId: string; accountName: string }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')

async function exchange(platform: OfficialPlatform, app: { id: string; secret: string }, code: string, redirect: string, verifier: string): Promise<Tokens> {
  if (platform === 'instagram') {
    const short = await call('https://api.instagram.com/oauth/access_token', form({
      client_id: app.id,
      client_secret: app.secret,
      grant_type: 'authorization_code',
      redirect_uri: redirect,
      code: code.replace(/#_$/, ''),
    }))
    const long = await call(
      `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: app.secret, access_token: str(short.access_token) })}`,
    )
    const access = str(long.access_token)
    const me = await call(`https://graph.instagram.com/me?${new URLSearchParams({ fields: 'user_id,username', access_token: access })}`)
    return { access, refresh: null, expiresIn: num(long.expires_in), accountId: str(me.user_id ?? short.user_id), accountName: `@${str(me.username)}` }
  }
  if (platform === 'youtube') {
    const t = await call('https://oauth2.googleapis.com/token', form({
      code,
      client_id: app.id,
      client_secret: app.secret,
      redirect_uri: redirect,
      grant_type: 'authorization_code',
    }))
    const access = str(t.access_token)
    const ch = await call('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      headers: { authorization: `Bearer ${access}` },
    })
    const item = Array.isArray(ch.items) ? (ch.items[0] as Json | undefined) : undefined
    if (!item) throw new Error('Bu Google hesabında YouTube kanalı bulunamadı.')
    const title = str((item.snippet as Json | undefined)?.title)
    return { access, refresh: str(t.refresh_token) || null, expiresIn: num(t.expires_in), accountId: str(item.id), accountName: title || str(item.id) }
  }
  const t = await call('https://api.x.com/2/oauth2/token', {
    ...form({ code, grant_type: 'authorization_code', redirect_uri: redirect, code_verifier: verifier, client_id: app.id }),
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: basic(app.id, app.secret) },
  })
  const access = str(t.access_token)
  const me = await call('https://api.x.com/2/users/me', { headers: { authorization: `Bearer ${access}` } })
  const data = (me.data ?? {}) as Json
  return { access, refresh: str(t.refresh_token) || null, expiresIn: num(t.expires_in), accountId: str(data.id), accountName: `@${str(data.username)}` }
}

function sameState(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function finishConnect(platform: OfficialPlatform, code: string, state: string, origin: string, actor: string) {
  const row = await load(platform)
  const fresh = row?.oauth_at && Date.now() - new Date(row.oauth_at).getTime() < STATE_MINUTES * 60_000
  if (!row?.oauth_state || !row.oauth_verifier_enc || !fresh || !sameState(row.oauth_state, state)) {
    throw new Error('Bağlantı isteğinin süresi doldu ya da tanınmadı. "Hesabı bağla"ya yeniden bas.')
  }
  const verifier = decryptSecret(row.oauth_verifier_enc)
  // The state is single use whatever the outcome.
  await rows(sql`UPDATE social_official SET oauth_state = NULL, oauth_verifier_enc = NULL, oauth_at = NULL WHERE platform = ${platform}`)
  try {
    const t = await exchange(platform, appOf(row), code, officialRedirectUri(origin, platform), verifier)
    if (!t.access || !t.accountId) throw new Error('Platform hesap bilgisini vermedi.')
    const expires = t.expiresIn ? new Date(Date.now() + t.expiresIn * 1000).toISOString() : null
    await rows(sql`
      UPDATE social_official SET
        access_enc = ${encryptSecret(t.access)},
        refresh_enc = ${t.refresh ? encryptSecret(t.refresh) : null},
        expires_at = ${expires},
        account_id = ${t.accountId.slice(0, 100)},
        account_name = ${t.accountName.slice(0, 120)},
        connected_at = now(),
        connected_by = ${actor.slice(0, 80)},
        last_error = NULL,
        updated_at = now()
      WHERE platform = ${platform}
    `)
    return t.accountName
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Bağlantı kurulamadı.'
    await rows(sql`UPDATE social_official SET last_error = ${message.slice(0, 300)}, updated_at = now() WHERE platform = ${platform}`)
    throw new Error(message)
  }
}

/** Valid access token for later posting and statistics; refreshes it when close to expiry. */
export async function officialAccessToken(platform: OfficialPlatform): Promise<string> {
  const row = await load(platform)
  if (!row?.access_enc) throw new Error('Hesap bağlı değil.')
  const expires = row.expires_at ? new Date(row.expires_at).getTime() : null
  if (!expires || expires - Date.now() > REFRESH_EARLY_MS) return decryptSecret(row.access_enc)
  const app = appOf(row)
  let t: Json
  try {
    if (platform === 'instagram') {
      t = await call(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: decryptSecret(row.access_enc) })}`)
    } else {
      if (!row.refresh_enc) throw new Error('Yenileme anahtarı yok, hesabı yeniden bağla.')
      const values = { grant_type: 'refresh_token', refresh_token: decryptSecret(row.refresh_enc), client_id: app.id }
      t = platform === 'youtube'
        ? await call('https://oauth2.googleapis.com/token', form({ ...values, client_secret: app.secret }))
        : await call('https://api.x.com/2/oauth2/token', {
            ...form(values),
            headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: basic(app.id, app.secret) },
          })
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Anahtar yenilenemedi.'
    await rows(sql`UPDATE social_official SET last_error = ${message.slice(0, 300)}, updated_at = now() WHERE platform = ${platform}`)
    throw new Error(message)
  }
  const access = str(t.access_token)
  if (!access) throw new Error('Platform yeni anahtar vermedi.')
  const expiresIn = num(t.expires_in)
  const nextRefresh = str(t.refresh_token)
  await rows(sql`
    UPDATE social_official SET
      access_enc = ${encryptSecret(access)},
      refresh_enc = ${nextRefresh ? encryptSecret(nextRefresh) : row.refresh_enc},
      expires_at = ${expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null},
      last_error = NULL,
      updated_at = now()
    WHERE platform = ${platform}
  `)
  return access
}
