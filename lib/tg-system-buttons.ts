import 'server-only'
import { decor } from '@/lib/tg-buttons'
import { getSetting, setSetting } from '@/lib/tg-hub'
import { SYSTEM_BUTTONS_KEY, cleanLooks, defaultText, type SystemButtonKey, type SystemLooks } from '@/lib/tg-system-buttons-shared'

const TTL_MS = 60_000
let cache: { looks: SystemLooks; until: number } | null = null

export async function getSystemLooks(): Promise<SystemLooks> {
  if (cache && cache.until > Date.now()) return cache.looks
  const raw = await getSetting(SYSTEM_BUTTONS_KEY).catch(() => null)
  let parsed: unknown = null
  try {
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    parsed = null
  }
  const looks = cleanLooks(parsed)
  cache = { looks, until: Date.now() + TTL_MS }
  return looks
}

export async function saveSystemLooks(input: unknown) {
  const looks = cleanLooks(input)
  await setSetting(SYSTEM_BUTTONS_KEY, JSON.stringify(looks))
  cache = { looks, until: Date.now() + TTL_MS }
  return looks
}

/** A system button with the panel's label, color and icon; the link or action stays the system's. */
export async function systemButton(key: SystemButtonKey, action: { url: string } | { callback_data: string }) {
  const look = (await getSystemLooks().catch(() => ({}) as SystemLooks))[key]
  return { text: look?.text || defaultText(key), ...action, ...decor(look ?? {}) }
}
