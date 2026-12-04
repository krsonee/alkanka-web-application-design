import 'server-only'
import { decor } from '@/lib/tg-buttons'
import { getSetting, setSetting } from '@/lib/tg-hub'
import {
  SUPPORT_MENU_KEY,
  SYSTEM_BUTTONS_KEY,
  cleanLooks,
  cleanMenu,
  defaultText,
  type SupportMenu,
  type SystemButtonKey,
  type SystemLooks,
} from '@/lib/tg-system-buttons-shared'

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

let menuCache: { menu: SupportMenu; until: number } | null = null

export async function getSupportMenu(): Promise<SupportMenu> {
  if (menuCache && menuCache.until > Date.now()) return menuCache.menu
  const raw = await getSetting(SUPPORT_MENU_KEY).catch(() => null)
  let parsed: unknown = null
  try {
    parsed = raw ? JSON.parse(raw) : null
  } catch {
    parsed = null
  }
  const menu = cleanMenu(parsed)
  menuCache = { menu, until: Date.now() + TTL_MS }
  return menu
}

export async function saveSupportMenu(input: unknown) {
  const menu = cleanMenu(input)
  await setSetting(SUPPORT_MENU_KEY, JSON.stringify(menu))
  menuCache = { menu, until: Date.now() + TTL_MS }
  return menu
}
