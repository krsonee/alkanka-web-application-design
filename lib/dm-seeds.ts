import 'server-only'

import type { DmButton, DmSourceKind } from '@/lib/tg-hub-shared'

export type DmSourceOption = { id: string; label: string }
export type DmSeed = { text: string; buttons: DmButton[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const kc = (n: number) => `${new Intl.NumberFormat('tr-TR').format(n)} KC`
const trDate = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d)
}
const isLink = (u: string) => /^https?:\/\//i.test(u)

async function site() {
  const { SITE_URL } = await import('@/lib/seo')
  return SITE_URL.replace(/\/$/, '')
}

/** Lists of a catalog kept as loose records: their shape differs between campaigns and bonuses. */
async function catalogList(kind: 'campaigns' | 'bonuses') {
  const { getCatalog } = await import('@/lib/catalog')
  const catalog = await getCatalog({ includeHidden: true })
  return ((catalog as unknown as Record<string, unknown>)[kind] as Record<string, unknown>[] | undefined) ?? []
}
const catalogTitle = (c: Record<string, unknown>) => str(c.title) || str(c.name) || str(c.headline) || 'Adsız'

export async function dmSources(kind: DmSourceKind): Promise<DmSourceOption[]> {
  if (kind === 'turnuva') {
    const { listTournaments } = await import('@/lib/tournaments')
    const all = await listTournaments()
    return all.slice(0, 60).map((t) => ({ id: String(t.id), label: `#${t.id} ${t.title}` }))
  }
  if (kind === 'gorev') {
    const { listTasks } = await import('@/lib/tasks')
    const all = await listTasks()
    return all.filter((t) => !t.archived).slice(0, 200).map((t) => ({ id: String(t.id), label: `#${t.id} ${t.title}` }))
  }
  if (kind === 'market') {
    const { listProducts } = await import('@/lib/market')
    const all = await listProducts({ includeInactive: false })
    return all.slice(0, 120).map((p) => ({ id: p.id, label: p.name }))
  }
  if (kind === 'sponsor') {
    const { listSites } = await import('@/lib/sites')
    const all = await listSites()
    return all.filter((s) => s.active).map((s) => ({ id: String(s.id), label: s.name }))
  }
  const list = await catalogList(kind === 'kampanya' ? 'campaigns' : 'bonuses')
  return list.filter((c) => str(c.id)).slice(0, 120).map((c) => ({ id: str(c.id), label: catalogTitle(c) }))
}

/** A ready, editable starting text for a record: the panel changes everything before anything is sent. */
export async function dmSeed(kind: DmSourceKind, id: string): Promise<DmSeed | null> {
  const base = await site()
  const { recordPath } = await import('@/lib/record-links')

  if (kind === 'turnuva') {
    const { getTournament } = await import('@/lib/tournaments')
    const t = await getTournament(Number(id))
    if (!t) return null
    const url = `${base}${recordPath('turnuva', t.id, t.title)}`
    const lines = [`🏆 <b>${esc(t.title)}</b>`, '', 'Yeni turnuva açıldı, kayıtlar başladı!']
    const start = trDate(t.startsAt)
    if (start) lines.push(`🗓 Başlangıç: <b>${esc(start)}</b>`)
    if (t.prizePool > 0) lines.push(`💰 Ödül havuzu: <b>${esc(kc(t.prizePool))}</b>`)
    if (t.prizeNote) lines.push(esc(t.prizeNote))
    lines.push('', 'Yerini kapmak için hemen kayıt ol 👇')
    return { text: lines.join('\n'), buttons: [{ text: 'Turnuvaya katıl', url, style: 'success' }] }
  }

  if (kind === 'gorev') {
    const { taskSeed } = await import('@/lib/task-announce')
    return taskSeed(Number(id))
  }

  if (kind === 'market') {
    const { listProducts } = await import('@/lib/market')
    const [productId, angle = 'yeni'] = id.split('~')
    const p = (await listProducts({ includeInactive: true })).find((x) => x.id === productId)
    if (!p) return null
    const url = `${base}${recordPath('market', p.id, p.name)}`
    const price = p.salePrice && p.salePrice < p.price ? `<s>${esc(kc(p.price))}</s> <b>${esc(kc(p.salePrice))}</b>` : `<b>${esc(kc(p.price))}</b>`
    const headline =
      angle === 'stok'
        ? 'Yeni stok geldi! Kaçıran tekrar alabilir.'
        : angle === 'az'
          ? `Son ${p.total > 0 ? `${p.stock} adet` : 'adetler'} kaldı, kaçırma!`
          : 'Markette yeni ürün!'
    const lines = [`🛍 <b>${esc(p.name)}</b>`, '', headline]
    if (p.description) lines.push(esc(p.description.slice(0, 400)))
    lines.push('', `Fiyat: ${price}`)
    if (p.sponsorName) lines.push(`Sponsor: ${esc(p.sponsorName)}`)
    if (p.total > 0) lines.push(`Stok: ${p.stock} adet`)
    return { text: lines.join('\n'), buttons: [{ text: 'Ürüne git', url, style: 'primary' }] }
  }

  if (kind === 'sponsor') {
    const { listSites } = await import('@/lib/sites')
    const s = (await listSites()).find((x) => String(x.id) === id)
    if (!s) return null
    const lines = [`🤝 <b>${esc(s.name)}</b> artık Alkanka sponsoru!`]
    if (s.tagline) lines.push('', esc(s.tagline))
    if (s.bonusText) lines.push('', `🎁 ${esc(s.bonusText)}`)
    if (s.bonusCode) lines.push(`Kod: <code>${esc(s.bonusCode)}</code>`)
    const go = [s.entryUrl, s.url].map(str).find(isLink)
    const buttons: DmButton[] = []
    if (go) buttons.push({ text: `${s.name.slice(0, 24)} sitesine git`, url: go, style: 'success' })
    buttons.push({ text: 'Sponsorlar', url: `${base}/sponsorlar`, beside: buttons.length > 0 })
    return { text: lines.join('\n'), buttons }
  }

  const list = await catalogList(kind === 'kampanya' ? 'campaigns' : 'bonuses')
  const c = list.find((x) => str(x.id) === id)
  if (!c) return null
  const title = catalogTitle(c)
  const detail = str(c.description) || str(c.text) || str(c.summary) || str(c.subtitle)
  const own = [c.url, c.link, c.href].map(str).find(isLink)
  const url = kind === 'kampanya' ? `${base}${recordPath('kampanya', str(c.id), title)}` : own || `${base}/kampanyalar`
  const lines = [`${kind === 'kampanya' ? '📣' : '🎁'} <b>${esc(title)}</b>`]
  if (detail) lines.push('', esc(detail.slice(0, 500)))
  const code = str(c.code)
  if (code) lines.push('', `Kod: <code>${esc(code)}</code>`)
  return { text: lines.join('\n'), buttons: [{ text: kind === 'kampanya' ? 'Kampanyaya git' : 'Bonusu al', url, style: 'success' }] }
}
