import 'server-only'
import { rows, sql } from '@/lib/db'
import { credit, debit, recordHistory, type Member } from '@/lib/member'
import { MARKET_ITEMS } from '@/components/alkanka/data'
import { assertCanBuy } from '@/lib/member-limits'
import { noteCoins } from '@/lib/wallet-ledger'
import { stockWarning } from '@/lib/market-stock'
import type { SponsorReminder } from '@/lib/sponsor-reminders'
import { isAllowedImage } from '@/lib/site-registry'
import { rewardDef, type DeliveryMode, type RewardKind } from '@/lib/market-shared'

export type MarketKind = 'alkanka' | 'sponsor'
export type RequestStatus = 'beklemede' | 'onaylandi' | 'reddedildi'

export type MarketProduct = {
  id: string
  kind: MarketKind
  sponsorId: string | null
  sponsorName: string | null
  sponsorSlug: string | null
  sponsorLogo?: string | null
  type: string
  name: string
  description: string
  delivery: string
  rules: string[]
  image: string
  price: number
  stock: number
  total: number
  perUser: number
  needsUsername: boolean
  active: boolean
  sort: number
  /** `auto`: the reward below lands on the account at purchase. `manual`: the purchase waits in the staff queue. */
  deliveryMode: DeliveryMode
  rewardKind: RewardKind
  rewardAmount: number
  featured: boolean
}

export type MarketRequest = {
  id: number
  itemId: string
  itemName: string
  sponsorName: string | null
  userId: string
  userName: string
  siteUsername: string | null
  price: number
  status: RequestStatus
  note: string | null
  createdAt: string
  resolvedAt: string | null
}

let ready: Promise<unknown> | null = null

function ensure() {
  ready ??= (async () => {
    await rows(sql`CREATE TABLE IF NOT EXISTS market_items (
      id text PRIMARY KEY,
      kind text NOT NULL DEFAULT 'alkanka',
      sponsor_id text,
      sponsor_name text,
      type text NOT NULL DEFAULT 'HEDİYE',
      name text NOT NULL,
      description text NOT NULL DEFAULT '',
      delivery text NOT NULL DEFAULT '',
      rules jsonb NOT NULL DEFAULT '[]',
      image text NOT NULL DEFAULT '',
      price int NOT NULL,
      stock int NOT NULL DEFAULT 0,
      total int NOT NULL DEFAULT 0,
      per_user int NOT NULL DEFAULT 1,
      needs_username boolean NOT NULL DEFAULT false,
      active boolean NOT NULL DEFAULT true,
      sort int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now())`)
    await rows(sql`CREATE TABLE IF NOT EXISTS market_requests (
      id serial PRIMARY KEY,
      item_id text NOT NULL,
      item_name text NOT NULL,
      sponsor_name text,
      user_id text NOT NULL,
      user_name text NOT NULL,
      site_username text,
      price int NOT NULL,
      status text NOT NULL DEFAULT 'beklemede',
      note text,
      created_at timestamptz NOT NULL DEFAULT now(),
      resolved_at timestamptz)`)
    await rows(sql`CREATE INDEX IF NOT EXISTS market_requests_status_idx ON market_requests (status, created_at DESC)`)
    await rows(sql`ALTER TABLE market_items ADD COLUMN IF NOT EXISTS delivery_mode text`)
    await rows(sql`ALTER TABLE market_items ADD COLUMN IF NOT EXISTS reward_kind text NOT NULL DEFAULT 'none'`)
    await rows(sql`ALTER TABLE market_items ADD COLUMN IF NOT EXISTS reward_amount int NOT NULL DEFAULT 0`)
    await rows(sql`ALTER TABLE market_items ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false`)
    // Products from before the delivery setting: keep the order members already see, and call automatic
    // only what the site really puts on the account. The rest waits for a staff member.
    const legacy = await rows<{ id: string }>(sql`SELECT id FROM market_items WHERE delivery_mode IS NULL LIMIT 1`)
    if (legacy.length) {
      await rows(sql`UPDATE market_items m SET sort = r.n FROM (
        SELECT id, (row_number() OVER (ORDER BY kind DESC, sort, created_at))::int AS n FROM market_items) r WHERE m.id = r.id`)
      for (const [id, reward] of Object.entries(LEGACY_REWARDS)) {
        await rows(sql`UPDATE market_items SET delivery_mode = 'auto', reward_kind = ${reward.kind}, reward_amount = ${reward.amount}
          WHERE id = ${id} AND kind = 'alkanka' AND delivery_mode IS NULL`)
      }
      await rows(sql`UPDATE market_items SET delivery_mode = 'manual' WHERE delivery_mode IS NULL`)
    }
    // The starter in-site products are defined in code and added once; staff edit them and add more from the panel.
    let sort = 0
    for (const i of MARKET_ITEMS) {
      const reward = LEGACY_REWARDS[i.id]
      await rows(sql`INSERT INTO market_items (id, kind, type, name, description, delivery, rules, image, price, stock, total, per_user, needs_username, sort,
          delivery_mode, reward_kind, reward_amount)
        VALUES (${i.id}, 'alkanka', ${i.type}, ${i.name}, ${i.description}, ${i.delivery}, ${JSON.stringify(i.rules)}::jsonb, ${i.image},
          ${i.price}, ${i.stock}, ${i.total}, ${i.limit}, ${Boolean(i.refOnly)}, ${sort++},
          ${reward ? 'auto' : 'manual'}, ${reward?.kind ?? 'none'}, ${reward?.amount ?? 0}) ON CONFLICT (id) DO NOTHING`)
    }
  })().catch((e) => {
    ready = null
    throw e
  })
  return ready
}

type ItemRow = {
  id: string; kind: MarketKind; sponsor_id: string | null; sponsor_name: string | null; type: string; name: string
  description: string; delivery: string; rules: string[]; image: string; price: number; stock: number; total: number
  per_user: number; needs_username: boolean; active: boolean; sort: number
  delivery_mode: string | null; reward_kind: string; reward_amount: number; featured: boolean
}

/** What the starter products have always put on the account, from before delivery became a setting. */
const LEGACY_REWARDS: Record<string, { kind: RewardKind; amount: number }> = {
  'cark-hakki': { kind: 'cark', amount: 3 },
  'zar-hakki': { kind: 'zar', amount: 5 },
  'seri-kalkani': { kind: 'kalkan', amount: 1 },
}

const AUTO_DONE_NOTE = 'Otomatik teslim edildi.'
const AUTO_FAILED_NOTE = 'Otomatik teslim yapılamadı. Üyenin hesabını kontrol et; eklenmediyse elle teslim edip onayla ya da reddedip iade et.'

const toProduct = (r: ItemRow): MarketProduct => {
  // A sponsor bonus is paid out on the partner site, so it can never be automatic.
  const reward = r.delivery_mode === 'auto' && r.kind !== 'sponsor' ? rewardDef(r.reward_kind) : null
  const amount = Math.floor(Number(r.reward_amount) || 0)
  const auto = reward !== null && amount > 0
  return {
    id: r.id, kind: r.kind, sponsorId: r.sponsor_id, sponsorName: r.sponsor_name, sponsorSlug: null, type: r.type, name: r.name,
    description: r.description, delivery: r.delivery, rules: Array.isArray(r.rules) ? r.rules : [], image: r.image,
    price: r.price, stock: r.stock, total: r.total, perUser: r.per_user, needsUsername: r.needs_username || r.kind === 'sponsor',
    active: r.active, sort: r.sort,
    deliveryMode: auto ? 'auto' : 'manual', rewardKind: auto ? reward.id : 'none', rewardAmount: auto ? amount : 0,
    featured: Boolean(r.featured),
  }
}

async function withSponsorSlugs(items: MarketProduct[]) {
  const { listSites } = await import('@/lib/sites')
  const sites = await listSites()
  return items.map((item) => {
    if (item.kind !== 'sponsor' || !item.sponsorId) return item
    const site = sites.find((row) => String(row.id) === item.sponsorId || row.slug === item.sponsorId)
    if (!site?.active || !site.slug) return item
    return { ...item, sponsorName: site.name, sponsorSlug: site.slug, sponsorLogo: site.logoUrl?.trim() || null }
  })
}

export async function listProducts(opts: { includeInactive?: boolean } = {}): Promise<MarketProduct[]> {
  await ensure()
  const r = opts.includeInactive
    ? await rows<ItemRow>(sql`SELECT * FROM market_items ORDER BY sort, created_at`)
    : await rows<ItemRow>(sql`SELECT * FROM market_items WHERE active ORDER BY sort, created_at`)
  const items = await withSponsorSlugs(r.map(toProduct))
  if (opts.includeInactive) return items
  return items.filter((item) => item.kind !== 'sponsor' || item.sponsorSlug)
}

export type ProductInput = Omit<MarketProduct, 'id' | 'needsUsername' | 'sponsorSlug'> & { id: string | null; needsUsername: boolean }

const MAX_PRICE = 10_000_000
const MAX_STOCK = 100_000
const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const int = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(Number(v) || 0)))

/** Products on sale that are sold out or about to be, for the panel's overview. Read when the screen opens. */
export async function stockReminders(): Promise<SponsorReminder[]> {
  const out: SponsorReminder[] = []
  for (const p of await listProducts()) {
    const warning = p.active ? stockWarning(p.stock, p.total) : null
    if (!warning) continue
    const empty = p.stock <= 0
    out.push({
      id: `stock-${p.id}`,
      kind: 'stock',
      urgent: empty,
      title: p.name,
      text: empty
        ? `Stok bitti (${p.total} üzerinden 0). Üyeler bu ürünü alamıyor; stok ekle ya da ürünü gizle.`
        : `Stok azaldı: ${p.total} üzerinden ${p.stock} kaldı. Bitmeden stok ekle.`,
      href: '/panel?b=market&v=urunler',
    })
  }
  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent))
}

export async function saveProduct(input: ProductInput) {
  await ensure()
  const name = clean(input.name, 120)
  if (!name) throw new Error('Ürün adı zorunlu.')
  const kind: MarketKind = input.kind === 'sponsor' ? 'sponsor' : 'alkanka'
  const { listSites } = await import('@/lib/sites')
  const sponsor = kind === 'sponsor' ? (await listSites()).find((site) => String(site.id) === String(input.sponsorId) && site.slug) : undefined
  if (kind === 'sponsor' && !sponsor) throw new Error('Sponsor site seçmelisin.')
  const sponsorName = sponsor ? clean(sponsor.name, 80) || null : null
  const id = input.id || `${kind === 'sponsor' ? 'sp' : 'ak'}-${Date.now().toString(36)}`
  const rules = (input.rules ?? []).map((x) => clean(x, 200)).filter(Boolean).slice(0, 12)
  const image = clean(input.image, 500)
  if (image && !isAllowedImage(image)) throw new Error('Görsel linki /images/ ile ya da https:// ile başlamalı.')
  if (Number(input.price) > MAX_PRICE) throw new Error(`Fiyat en fazla ${MAX_PRICE.toLocaleString('tr-TR')} KC olabilir.`)
  if (Number(input.total) > MAX_STOCK || Number(input.stock) > MAX_STOCK) throw new Error(`Stok en fazla ${MAX_STOCK.toLocaleString('tr-TR')} olabilir.`)
  const total = int(input.total, 0, MAX_STOCK)
  if (total > 0 && Number(input.stock) > total) throw new Error(`Kalan stok (${Number(input.stock)}) toplam stoktan (${total}) fazla olamaz.`)
  const stock = Math.min(int(input.stock, 0, MAX_STOCK), total || MAX_STOCK)
  const auto = input.deliveryMode === 'auto'
  if (auto && kind === 'sponsor') throw new Error('Sponsor bonusu sponsor sitede elle yüklenir. Teslim türünü "Elle" seç.')
  const reward = auto ? rewardDef(input.rewardKind) : null
  if (auto && !reward) throw new Error('Otomatik teslim için hesaba ne ekleneceğini seç.')
  const rewardAmount = reward ? Math.floor(Number(input.rewardAmount) || 0) : 0
  if (reward && (rewardAmount < 1 || rewardAmount > reward.max)) {
    throw new Error(`${reward.label} miktarı 1 ile ${reward.max.toLocaleString('tr-TR')} arasında olmalı.`)
  }
  // The place in the list only changes by dragging; a new product goes to the end.
  const next = await rows<{ n: number }>(sql`SELECT COALESCE(max(sort), 0) + 1 AS n FROM market_items`)
  await rows(sql`INSERT INTO market_items (id, kind, sponsor_id, sponsor_name, type, name, description, delivery, rules, image, price, stock, total, per_user, needs_username, active, sort,
      delivery_mode, reward_kind, reward_amount, featured)
    VALUES (${id}, ${kind}, ${kind === 'sponsor' ? clean(input.sponsorId, 80) || null : null}, ${sponsorName}, ${clean(input.type, 30) || 'HEDİYE'}, ${name},
      ${clean(input.description, 600)}, ${clean(input.delivery, 300)}, ${JSON.stringify(rules)}::jsonb, ${image},
      ${int(input.price, 1, MAX_PRICE)}, ${stock}, ${total}, ${int(input.perUser, 1, 100)}, ${Boolean(input.needsUsername) || kind === 'sponsor'},
      ${input.active !== false}, ${Number(next[0]?.n ?? 0)},
      ${reward ? 'auto' : 'manual'}, ${reward?.id ?? 'none'}, ${rewardAmount}, ${Boolean(input.featured)})
    ON CONFLICT (id) DO UPDATE SET kind = EXCLUDED.kind, sponsor_id = EXCLUDED.sponsor_id, sponsor_name = EXCLUDED.sponsor_name,
      type = EXCLUDED.type, name = EXCLUDED.name, description = EXCLUDED.description, delivery = EXCLUDED.delivery, rules = EXCLUDED.rules,
      image = EXCLUDED.image, price = EXCLUDED.price, stock = EXCLUDED.stock, total = EXCLUDED.total, per_user = EXCLUDED.per_user,
      needs_username = EXCLUDED.needs_username, active = EXCLUDED.active,
      delivery_mode = EXCLUDED.delivery_mode, reward_kind = EXCLUDED.reward_kind, reward_amount = EXCLUDED.reward_amount, featured = EXCLUDED.featured`)
  return id
}

/** Saves the dragged order. `ids` is the whole list, first to last. */
export async function reorderProducts(ids: string[]) {
  await ensure()
  const list = [...new Set(ids.map(String))].slice(0, 1000)
  if (!list.length) return
  await rows(sql`UPDATE market_items m SET sort = o.n::int FROM (
      SELECT value AS id, ordinality AS n FROM jsonb_array_elements_text(${JSON.stringify(list)}::jsonb) WITH ORDINALITY) o
    WHERE m.id = o.id`)
}

export async function deleteProduct(id: string) {
  await ensure()
  await rows(sql`DELETE FROM market_items WHERE id = ${id}`)
}

export async function requestProduct(member: Member, itemId: string, siteUsername: string | null) {
  const { withUserLock } = await import('@/lib/user-lock')
  return withUserLock(`market:${member.id}`, () => requestProductLocked(member, itemId, siteUsername))
}

async function requestProductLocked(member: Member, itemId: string, siteUsername: string | null) {
  await ensure()
  const found = await rows<ItemRow>(sql`SELECT * FROM market_items WHERE id = ${itemId} AND active`)
  if (!found[0]) throw new Error('Ürün bulunamadı.')
  const item = toProduct(found[0])
  const username = clean(siteUsername, 60)
  if (item.needsUsername && username.length < 2) throw new Error('Site kullanıcı adını yazmalısın.')

  const used = await rows<{ c: string }>(sql`SELECT count(*) AS c FROM market_requests
    WHERE user_id = ${member.id} AND item_id = ${item.id} AND status <> 'reddedildi'`)
  if (Number(used[0]?.c ?? 0) >= item.perUser) throw new Error(`Bu üründen en fazla ${item.perUser} adet alabilirsin.`)
  const { marketDiscountPct, discounted } = await import('@/lib/boosts')
  const pct = item.kind === 'sponsor' ? 0 : await marketDiscountPct(member.id).catch(() => 0)
  const price = discounted(item.price, pct)
  await assertCanBuy(member.id, price)
  const { roleBlocks } = await import('@/lib/kanka-puan')
  if (await roleBlocks(member.id, 'market')) throw new Error('Bu rolle marketten alışveriş yapılamıyor.')

  const reserved = await rows(sql`UPDATE market_items SET stock = stock - 1 WHERE id = ${item.id} AND stock > 0 RETURNING stock`)
  if (!reserved.length) throw new Error('Stok tükendi.')
  if (!(await debit(member.id, price, 'Market alışverişi'))) {
    await rows(sql`UPDATE market_items SET stock = stock + 1 WHERE id = ${item.id}`)
    throw new Error('Kanka Coin bakiyen yetersiz.')
  }

  // An automatic product lands on the account right here. Anything the site did not deliver waits for a
  // staff member, so a paid purchase is never marked as handed over when nothing was.
  let delivered: Delivered = null
  let failed = false
  if (item.deliveryMode === 'auto') {
    try {
      delivered = await deliverReward(member.id, item)
    } catch (e) {
      console.error('[market] otomatik teslim yapılamadı', item.id, e)
      failed = true
    }
  }
  const autoApprove = delivered !== null
  await rows(sql`INSERT INTO market_requests (item_id, item_name, sponsor_name, user_id, user_name, site_username, price, status, note, resolved_at)
    VALUES (${item.id}, ${item.name}, ${item.sponsorName}, ${member.id}, ${member.name}, ${username || null}, ${price},
      ${autoApprove ? 'onaylandi' : 'beklemede'}, ${autoApprove ? AUTO_DONE_NOTE : failed ? AUTO_FAILED_NOTE : null}, ${autoApprove ? new Date().toISOString() : null})`)
  await recordHistory({ userId: member.id, userName: member.name, game: 'market', mode: 'harcama', opponent: item.name, stake: price, result: 'loss', delta: -price })
  if (autoApprove) return { ...item, price, delivered, auto: true }
  const { notifyApproval } = await import('@/lib/telegram-bots')
  await notifyApproval('market', {
    uye: member.name,
    detay: `${item.name} (${price} KC${pct ? `, %${pct} indirimli` : ''})${username ? ` · Site kullanıcı adı: ${username}` : ''}`,
  }).catch(() => {})
  return { ...item, price, delivered, auto: false }
}

/** What an in-site purchase put on the account, so the buyer can be told the exact new total. */
export type Delivered =
  | { kind: 'plays'; game: 'cark' | 'zar' | 'sandik'; amount: number; total: number }
  | { kind: 'shield'; total: number }
  | { kind: 'coins'; amount: number }
  | null

/** Puts an in-site product on the account. Null means the site cannot deliver this product by itself. */
export async function deliverInSiteItem(userId: string, itemId: string): Promise<Delivered> {
  await ensure()
  const found = await rows<ItemRow>(sql`SELECT * FROM market_items WHERE id = ${itemId}`)
  const item = found[0] ? toProduct(found[0]) : null
  return item?.deliveryMode === 'auto' ? deliverReward(userId, item) : null
}

async function deliverReward(userId: string, item: Pick<MarketProduct, 'name' | 'rewardKind' | 'rewardAmount'>): Promise<Delivered> {
  const amount = item.rewardAmount
  if (amount <= 0) return null
  if (item.rewardKind === 'cark' || item.rewardKind === 'zar' || item.rewardKind === 'sandik') {
    const { grantExtraPlays } = await import('@/lib/mini-extras')
    const total = await grantExtraPlays(userId, item.rewardKind, amount)
    return { kind: 'plays', game: item.rewardKind, amount, total }
  }
  if (item.rewardKind === 'kc') {
    await credit(userId, amount, `Market ödülü: ${item.name}`)
    return { kind: 'coins', amount }
  }
  if (item.rewardKind === 'kalkan') {
    await rows(sql`CREATE TABLE IF NOT EXISTS streak_shields (user_id text PRIMARY KEY, count int NOT NULL DEFAULT 0, used int NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now())`)
    const [r] = await rows<{ count: number }>(sql`INSERT INTO streak_shields (user_id, count) VALUES (${userId}, ${amount})
      ON CONFLICT (user_id) DO UPDATE SET count = streak_shields.count + ${amount}, updated_at = now() RETURNING count`)
    return { kind: 'shield', total: Number(r?.count ?? amount) }
  }
  return null
}

type ReqRow = {
  id: number; item_id: string; item_name: string; sponsor_name: string | null; user_id: string; user_name: string
  site_username: string | null; price: number; status: RequestStatus; note: string | null; created_at: string; resolved_at: string | null
}

const toRequest = (r: ReqRow): MarketRequest => ({
  id: r.id, itemId: r.item_id, itemName: r.item_name, sponsorName: r.sponsor_name, userId: r.user_id, userName: r.user_name,
  siteUsername: r.site_username, price: r.price, status: r.status, note: r.note,
  createdAt: new Date(r.created_at).toISOString(), resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : null,
})

export async function listRequests(limit = 100): Promise<MarketRequest[]> {
  await ensure()
  const r = await rows<ReqRow>(sql`SELECT * FROM market_requests
    ORDER BY (status = 'beklemede') DESC, created_at DESC LIMIT ${limit}`)
  return r.map(toRequest)
}

export async function myRequests(userId: string): Promise<MarketRequest[]> {
  await ensure()
  const r = await rows<ReqRow>(sql`SELECT * FROM market_requests WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 20`)
  return r.map(toRequest)
}

/** How many of each product the member already holds a request for; a rejected one gives the right back. */
export async function myBought(userId: string): Promise<Record<string, number>> {
  await ensure()
  const r = await rows<{ item_id: string; c: string }>(sql`SELECT item_id, count(*) AS c FROM market_requests
    WHERE user_id = ${userId} AND status <> 'reddedildi' GROUP BY item_id`)
  return Object.fromEntries(r.map((row) => [row.item_id, Number(row.c)]))
}

export async function pendingCount(): Promise<number> {
  await ensure()
  const r = await rows<{ c: string }>(sql`SELECT count(*) AS c FROM market_requests WHERE status = 'beklemede'`)
  return Number(r[0]?.c ?? 0)
}

export async function resolveRequest(id: number, approve: boolean, note: string) {
  if (note.trim().length > 300) throw new Error(`Not en fazla 300 karakter olabilir (şu an ${note.trim().length}). Üyeye yarım not gitmesin diye kaydedilmedi.`)
  await ensure()
  if (approve) {
    const r = await rows<ReqRow>(sql`UPDATE market_requests SET status = 'onaylandi',
      note = ${clean(note, 300) || null}, resolved_at = now() WHERE id = ${id} AND status = 'beklemede' RETURNING *`)
    if (!r[0]) throw new Error('Talep bulunamadı ya da zaten sonuçlandı.')
    return
  }
  // One statement, so a rejected request can never be left without its refund and its stock.
  const r = await rows<ReqRow & { refunded: string }>(sql`WITH req AS (
      UPDATE market_requests SET status = 'reddedildi', note = ${clean(note, 300) || null}, resolved_at = now()
      WHERE id = ${id} AND status = 'beklemede' RETURNING *
    ), refund AS (
      UPDATE wallets w SET balance = w.balance + req.price, updated_at = now() FROM req WHERE w.user_id = req.user_id RETURNING w.user_id
    ), restock AS (
      UPDATE market_items i SET stock = i.stock + 1 FROM req WHERE i.id = req.item_id RETURNING i.id
    )
    SELECT req.*, (SELECT count(*) FROM refund) AS refunded, (SELECT count(*) FROM restock) AS restocked FROM req`)
  const req = r[0]
  if (!req) throw new Error('Talep bulunamadı ya da zaten sonuçlandı.')
  // A member who paid always has a wallet row; this only covers one that was removed since.
  if (Number(req.refunded) === 0) await credit(req.user_id, req.price, 'Market iadesi')
  else await noteCoins(req.user_id, Number(req.price), 'Market iadesi')
}
