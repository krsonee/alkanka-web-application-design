export type ChatButton = { text: string; url: string }

type Entity = { type: string; offset: number; length: number; url?: string }
type Keyboard = { inline_keyboard?: { text?: string; url?: string }[][] }

const MAX_BUTTONS = 8

/** Only web and Telegram addresses become clickable; anything else stays plain text. */
export function safeHref(raw: string | undefined | null): string | null {
  const url = String(raw ?? '').trim()
  if (/^https?:\/\/[^\s<>"']+$/i.test(url)) return url
  const tg = url.match(/^tg:\/\/resolve\?domain=([A-Za-z0-9_]{4,32})/i)
  if (tg) return `https://t.me/${tg[1]}`
  return null
}

const LABEL_FENCE = /[[\]]/g

/**
 * The post body with every hidden link kept as `[label](url)`, so the site can show it clickable.
 * Plain addresses and @channels are already in the text and are linked when shown.
 */
export function bodyWithLinks(text: string, entities: Entity[] = []) {
  const links = entities
    .filter((e) => e.type === 'text_link' && e.length > 0 && safeHref(e.url))
    .sort((a, b) => a.offset - b.offset)
  let out = ''
  let at = 0
  for (const e of links) {
    if (e.offset < at) continue
    const label = text.slice(e.offset, e.offset + e.length).replace(LABEL_FENCE, '').trim()
    out += text.slice(at, e.offset)
    out += label ? `[${label}](${safeHref(e.url)})` : ''
    at = e.offset + e.length
  }
  return (out + text.slice(at)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Link buttons under a post, in reading order. Callback buttons do nothing on the site and are left out. */
export function linkButtons(markup?: Keyboard | null): ChatButton[] {
  const out: ChatButton[] = []
  for (const row of markup?.inline_keyboard ?? []) {
    for (const b of row ?? []) {
      const url = safeHref(b?.url)
      const text = String(b?.text ?? '').trim()
      if (url && text && out.length < MAX_BUTTONS) out.push({ text: text.slice(0, 60), url })
    }
  }
  return out
}

export function parseButtons(raw: unknown): ChatButton[] {
  if (!raw) return []
  try {
    const list = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!Array.isArray(list)) return []
    return list
      .map((b) => ({ text: String(b?.text ?? '').slice(0, 60), url: safeHref(b?.url) }))
      .filter((b): b is ChatButton => Boolean(b.text && b.url))
      .slice(0, MAX_BUTTONS)
  } catch {
    return []
  }
}

export type TextPart = { text: string; href?: string }

const TOKEN = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)|(?<![\w@])@([A-Za-z][A-Za-z0-9_]{3,31})\b|\b(t\.me\/[A-Za-z0-9_+/-]+)/g

/** Splits a chat message into text and links for display. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let at = 0
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0
    if (i > at) parts.push({ text: text.slice(at, i) })
    if (m[1] && m[2]) parts.push({ text: m[1], href: m[2] })
    else if (m[3]) {
      const url = m[3].replace(/[.,!?;:]+$/, '')
      parts.push({ text: url, href: url })
      if (url.length < m[3].length) parts.push({ text: m[3].slice(url.length) })
    } else if (m[4]) parts.push({ text: `@${m[4]}`, href: `https://t.me/${m[4]}` })
    else if (m[5]) parts.push({ text: m[5], href: `https://${m[5]}` })
    at = i + m[0].length
  }
  if (at < text.length) parts.push({ text: text.slice(at) })
  return parts
}
