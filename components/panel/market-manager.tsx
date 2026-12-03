'use client'

import { useId, useState, useTransition, type ReactNode } from 'react'
import { Check, LayoutGrid, List, PackageOpen, Pencil, Plus, Search, Star, Trash2, UserCheck, X, Zap } from 'lucide-react'
import { askConfirm, askReason } from '@/components/panel/confirm-dialog'
import { MarketGuide } from '@/components/panel/area-guides'
import { Flash } from '@/components/panel/flash'
import { HideButton } from '@/components/panel/hide-button'
import { ImageField } from '@/components/panel/image-field'
import { RecordLink } from '@/components/panel/record-link'
import { SideSheet } from '@/components/panel/side-sheet'
import { SortableList, mergeOrder, useOrder } from '@/components/panel/sortable-list'
import { useUrlTab } from '@/components/panel/use-url-tab'
import {
  deleteMarketProductAction,
  reorderMarketProductsAction,
  resolveMarketRequestAction,
  saveMarketProductAction,
} from '@/app/panel/market-actions'
import type { MarketProduct, MarketRequest, ProductInput } from '@/lib/market'
import { productImage } from '@/lib/market-image'
import {
  NO_FILTER,
  REWARD_KINDS,
  deliveryText,
  filterProducts,
  filterRequests,
  isAuto,
  isFiltering,
  rewardDef,
  rewardText,
  type ProductFilter,
  type RequestFilter,
} from '@/lib/market-shared'
import { stockLevel, stockWarning } from '@/lib/market-stock'
import { cn } from '@/lib/utils'

type SponsorOption = { id: string; name: string }
type Result = { ok: true; message?: string } | { ok: false; error: string }

const EMPTY: ProductInput = {
  id: null, kind: 'sponsor', sponsorId: null, sponsorName: null, type: 'SPONSOR BONUSU', name: '', description: '', delivery: '',
  rules: [], image: '', price: 1000, stock: 10, total: 10, perUser: 1, needsUsername: true, active: true, sort: 0,
  deliveryMode: 'manual', rewardKind: 'none', rewardAmount: 0, featured: false,
}

const field = 'h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary'
const iconButton = 'flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground'

const MARKET_REJECT_REASONS = ['Site kullanıcı adı hatalı ya da eksik', 'Sponsor sitede hesap bulunamadı', 'Bu ürün şu an verilemiyor']

const kc = (n: number) => `${n.toLocaleString('tr-TR')} KC`

export function MarketManager({ products, requests, sponsors }: { products: MarketProduct[]; requests: MarketRequest[]; sponsors: SponsorOption[] }) {
  const [view, setView] = useUrlTab<'talepler' | 'urunler'>(['talepler', 'urunler'], 'talepler', 'v')
  const [editing, setEditing] = useState<ProductInput | null>(null)
  const [sheetError, setSheetError] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [filter, setFilter] = useState<ProductFilter>(NO_FILTER)
  const [layout, setLayout] = useState<'tablo' | 'kart'>('tablo')
  const [pending, start] = useTransition()
  const formId = useId()
  const order = useOrder(products, (p) => p.id)
  const shown = filterProducts(order.ordered, filter)
  const waiting = requests.filter((r) => r.status === 'beklemede')
  const lowStock = products.filter((p) => p.active && stockLevel(p.stock, p.total) !== 'ok').sort((a, b) => a.stock - b.stock)

  function run(p: Promise<Result>, after?: () => void, failed?: () => void) {
    start(async () => {
      const res = await p
      setMsg(res.ok ? { ok: true, text: res.message ?? 'Kaydedildi.' } : { ok: false, text: res.error })
      if (res.ok) after?.()
      else failed?.()
    })
  }

  function open(value: ProductInput) {
    setSheetError(null)
    setEditing(value)
  }

  // The pane covers the page, so a failed save has to be told inside it.
  function save(value: ProductInput) {
    setSheetError(null)
    start(async () => {
      const res = await saveMarketProductAction(value)
      if (!res.ok) return setSheetError(res.error)
      setMsg({ ok: true, text: res.message ?? 'Kaydedildi.' })
      setEditing(null)
    })
  }

  function move(visible: string[]) {
    const next = mergeOrder(order.ordered.map((p) => p.id), visible)
    order.set(next)
    run(reorderMarketProductsAction(next), undefined, order.reset)
  }

  const actions = (p: MarketProduct) => (
    <>
      <RecordLink kind="market" id={p.id} name={p.name} compact className="contents" />
      <HideButton key={`${p.id}-${p.active}`} kind="market" id={p.id} hidden={!p.active} label={p.name} />
      <button type="button" aria-label={`${p.name} düzenle`} onClick={() => open({ ...p })} className={iconButton}>
        <Pencil className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={`${p.name} sil`}
        onClick={() => void askConfirm(`${p.name} silinsin mi?`).then((ok) => ok && run(deleteMarketProductAction(p.id)))}
        className={cn(iconButton, 'hover:text-destructive')}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </>
  )

  return (
    <div className="flex flex-col gap-5">
      <MarketGuide />
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['talepler', `Talepler${waiting.length ? ` (${waiting.length} bekliyor)` : ''}`],
            ['urunler', `Ürünler (${products.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-semibold',
              view === key ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
        <Flash ok={msg?.ok} text={msg?.text} token={msg} />
      </div>

      {lowStock.length > 0 && (
        <div role="status" className="flex flex-col gap-2 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <PackageOpen className="size-4 text-primary" aria-hidden="true" />
            {`Stoku azalan ya da biten ${lowStock.length} ürün var`}
          </p>
          <ul className="flex flex-col gap-1 text-muted-foreground">
            {lowStock.map((p) => (
              <li key={p.id}>
                <span className="font-medium text-foreground">{p.name}</span>
                {`: ${stockWarning(p.stock, p.total)} (toplam ${p.total})`}
              </li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Stok eklemek için Ürünler sekmesinde ürünün kalemine bas, &quot;Kalan stok&quot; alanını artır. Satmayacaksan ürünü gizle; gizli ürün için uyarı çıkmaz.
          </p>
        </div>
      )}

      {view === 'talepler' ? (
        <RequestList requests={requests} pending={pending} onResolve={(id, ok, note) => run(resolveMarketRequestAction(id, ok, note))} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => open({ ...EMPTY })}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" aria-hidden="true" />
              Yeni ürün
            </button>
            <label className="relative min-w-48 flex-1">
              <span className="sr-only">Ürün ara</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={filter.q}
                onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))}
                placeholder="Ürün, sponsor ya da etiket ara"
                className={cn(field, 'w-full pl-9')}
              />
            </label>
            <select
              aria-label="Tür süzgeci"
              value={filter.kind}
              onChange={(e) => setFilter((f) => ({ ...f, kind: e.target.value as ProductFilter['kind'] }))}
              className={field}
            >
              <option value="hepsi">Tüm türler</option>
              <option value="sponsor">Sponsor bonusu</option>
              <option value="alkanka">Site içi ürün</option>
            </select>
            <select
              aria-label="Stok süzgeci"
              value={filter.stock}
              onChange={(e) => setFilter((f) => ({ ...f, stock: e.target.value as ProductFilter['stock'] }))}
              className={field}
            >
              <option value="hepsi">Tüm stoklar</option>
              <option value="azalan">Stoku azalan</option>
              <option value="biten">Stoku biten</option>
              <option value="gizli">Gizli ürünler</option>
            </select>
            <select
              aria-label="Teslim süzgeci"
              value={filter.delivery}
              onChange={(e) => setFilter((f) => ({ ...f, delivery: e.target.value as ProductFilter['delivery'] }))}
              className={field}
            >
              <option value="hepsi">Tüm teslimler</option>
              <option value="auto">Otomatik teslim</option>
              <option value="manual">Elle teslim</option>
            </select>
            <div role="group" aria-label="Görünüm" className="flex rounded-lg border border-border bg-card p-0.5">
              {(
                [
                  ['tablo', 'Tablo', List],
                  ['kart', 'Kart', LayoutGrid],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={layout === key}
                  onClick={() => setLayout(key)}
                  className={cn(
                    'flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold',
                    layout === key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {isFiltering(filter) ? `${products.length} üründen ${shown.length} tanesi görünüyor. ` : ''}
            Tutamaçtan sürükleyerek sıraladığın düzen markette aynen görünür. &quot;Otomatik&quot; ürün satın alınınca hesaba kendiliğinden eklenir; &quot;Elle&quot; ürün Talepler sekmesine düşer.
            {isFiltering(filter) && (
              <button type="button" onClick={() => setFilter(NO_FILTER)} className="ml-2 font-semibold text-primary underline-offset-2 hover:underline">
                Süzgeci temizle
              </button>
            )}
          </p>

          {shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {products.length === 0 ? 'Henüz ürün yok. "Yeni ürün" ile ilkini ekle.' : 'Bu süzgece uyan ürün yok.'}
            </p>
          ) : (
            <SortableList
              key={layout}
              items={shown}
              idOf={(p) => p.id}
              nameOf={(p) => p.name}
              onMove={move}
              disabled={pending}
              layout={layout === 'kart' ? 'grid' : 'list'}
              className={layout === 'kart' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'flex flex-col divide-y divide-border rounded-xl border border-border bg-card'}
              itemClassName={layout === 'kart' ? 'overflow-hidden rounded-xl border border-border bg-card' : 'bg-card first:rounded-t-xl last:rounded-b-xl'}
            >
              {(p, handle) =>
                layout === 'kart' ? <ProductCard p={p} handle={handle} actions={actions(p)} /> : <ProductRow p={p} handle={handle} actions={actions(p)} />
              }
            </SortableList>
          )}
        </div>
      )}

      {editing && (
        <SideSheet
          title={editing.id ? editing.name || 'Ürün' : 'Yeni ürün'}
          eyebrow={editing.id ? 'Ürünü düzenle' : 'Market'}
          onClose={() => setEditing(null)}
          size="lg"
          footer={
            <>
              {sheetError && (
                <p role="alert" className="w-full text-sm font-medium text-destructive">
                  {sheetError}
                </p>
              )}
              <button type="submit" form={formId} disabled={pending} className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {pending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-lg border border-border px-4 text-sm font-semibold text-muted-foreground">
                Vazgeç
              </button>
            </>
          }
        >
          <ProductForm key={editing.id ?? 'yeni'} formId={formId} value={editing} sponsors={sponsors} onSave={save} />
        </SideSheet>
      )}
    </div>
  )
}

function KindBadge({ p }: { p: MarketProduct }) {
  return (
    <span className={cn('max-w-40 truncate rounded px-2 py-0.5 text-xs font-bold uppercase', p.kind === 'sponsor' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-foreground')}>
      {p.kind === 'sponsor' ? (p.sponsorName ?? 'Sponsor') : 'AL KANKA'}
    </span>
  )
}

function DeliveryBadge({ p }: { p: MarketProduct }) {
  const auto = isAuto(p)
  const Icon = auto ? Zap : UserCheck
  return (
    <span className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', auto ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground')}>
      <Icon className="size-3" aria-hidden="true" />
      {deliveryText(p)}
    </span>
  )
}

function StockBadge({ p }: { p: MarketProduct }) {
  const level = stockLevel(p.stock, p.total)
  return (
    <span className="flex items-center gap-1.5 text-xs tabular-nums">
      <span className={level === 'out' ? 'text-destructive' : 'text-muted-foreground'}>{`Stok ${p.stock}/${p.total}`}</span>
      {p.active && level !== 'ok' && (
        <span className={cn('rounded-full px-2 py-0.5 font-semibold', level === 'low' ? 'bg-primary/15 text-primary' : 'bg-destructive/15 text-destructive')}>
          {level === 'low' ? 'Azaldı' : 'Bitti'}
        </span>
      )}
    </span>
  )
}

function ProductName({ p }: { p: MarketProduct }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
      {p.featured && <Star className="size-3.5 shrink-0 fill-primary text-primary" aria-label="Öne çıkan" />}
      <span className="truncate">{p.name}</span>
      {!p.active && <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Gizli</span>}
    </span>
  )
}

function ProductRow({ p, handle, actions }: { p: MarketProduct; handle: ReactNode; actions: ReactNode }) {
  return (
    <div data-find={`product-${p.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 text-sm">
      {handle}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={productImage(p)} alt="" className={cn('size-10 shrink-0 rounded-md object-cover', !p.active && 'opacity-50')} />
      <div className="flex min-w-40 flex-1 flex-col gap-1">
        <ProductName p={p} />
        <span className="flex flex-wrap items-center gap-1.5">
          <KindBadge p={p} />
          <DeliveryBadge p={p} />
        </span>
      </div>
      <span className="text-xs font-semibold tabular-nums text-foreground">{kc(p.price)}</span>
      <StockBadge p={p} />
      <div className="flex items-center gap-0.5">{actions}</div>
    </div>
  )
}

function ProductCard({ p, handle, actions }: { p: MarketProduct; handle: ReactNode; actions: ReactNode }) {
  return (
    <div data-find={`product-${p.id}`} className="flex h-full flex-col text-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={productImage(p)} alt="" className={cn('aspect-[16/9] w-full bg-secondary object-cover', !p.active && 'opacity-50')} />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <ProductName p={p} />
        <span className="flex flex-wrap items-center gap-1.5">
          <KindBadge p={p} />
          <DeliveryBadge p={p} />
        </span>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold tabular-nums text-foreground">{kc(p.price)}</span>
          <StockBadge p={p} />
        </div>
        <span className="text-xs text-muted-foreground">{`Kişi başı en fazla ${p.perUser}`}</span>
      </div>
      <div className="flex items-center gap-0.5 border-t border-border px-2 py-1.5">
        {handle}
        <span className="flex-1" />
        {actions}
      </div>
    </div>
  )
}

const REQUEST_TABS: [RequestFilter, string][] = [
  ['beklemede', 'Bekleyen'],
  ['sonuc', 'Sonuçlanan'],
  ['hepsi', 'Hepsi'],
]

function RequestList({ requests, pending, onResolve }: { requests: MarketRequest[]; pending: boolean; onResolve: (id: number, ok: boolean, note: string) => void }) {
  const [notes, setNotes] = useState<Record<number, string>>({})
  const waiting = requests.filter((r) => r.status === 'beklemede').length
  const [status, setStatus] = useState<RequestFilter>(waiting ? 'beklemede' : 'hepsi')
  const [q, setQ] = useState('')
  const shown = filterRequests(requests, status, q)
  const counts: Record<RequestFilter, number> = { beklemede: waiting, sonuc: requests.length - waiting, hepsi: requests.length }

  if (!requests.length) return <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Henüz talep yok.</p>
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Talep durumu" className="flex rounded-lg border border-border bg-card p-0.5">
          {REQUEST_TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => setStatus(key)}
              className={cn(
                'h-9 rounded-md px-3 text-xs font-semibold',
                status === key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {`${label} (${counts[key]})`}
            </button>
          ))}
        </div>
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Talep ara</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Üye, ürün ya da site kullanıcı adı ara"
            className={cn(field, 'w-full pl-9')}
          />
        </label>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Buraya sadece elle teslim edilen ürünler onay için düşer. Otomatik teslim edilenler &quot;Sonuçlanan&quot; altında kayıt olarak durur. Liste son 100 talebi gösterir.
      </p>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {status === 'beklemede' && !q.trim() ? 'Bekleyen talep yok.' : 'Bu süzgece uyan talep yok.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((r) => (
            <li key={r.id} className={cn('flex flex-col gap-2 rounded-xl border bg-card p-3', r.status === 'beklemede' ? 'border-primary/50' : 'border-border opacity-75')}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-foreground">{r.itemName}</span>
                <span className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString('tr-TR')}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                <div><dt className="text-muted-foreground">Üye</dt><dd className="font-medium text-foreground">{r.userName}</dd></div>
                <div><dt className="text-muted-foreground">Site</dt><dd className="font-medium text-foreground">{r.sponsorName ?? 'AL KANKA'}</dd></div>
                <div><dt className="text-muted-foreground">Site kullanıcı adı</dt><dd className="select-all font-mono font-bold text-primary">{r.siteUsername ?? '—'}</dd></div>
                <div><dt className="text-muted-foreground">Tutar</dt><dd className="font-medium text-foreground tabular-nums">{kc(r.price)}</dd></div>
              </dl>
              {r.status === 'beklemede' ? (
                <>
                  {r.note && (
                    <p role="note" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium leading-relaxed text-destructive">
                      {r.note}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={notes[r.id] ?? ''}
                      onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                      maxLength={300}
                      aria-label={`${r.userName} için not (en fazla 300 karakter, üyeye görünür)`}
                      placeholder="Not (opsiyonel, üyeye görünür, en fazla 300 karakter)"
                      className={cn(field, 'min-w-0 flex-1')}
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void askConfirm(`${r.userName} adlı üyenin "${r.itemName}" talebi onaylansın mı? Onay geri alınamaz; ödülü üyeye teslim ettiğinden emin ol.`).then(
                          (ok) => ok && onResolve(r.id, true, notes[r.id] ?? ''),
                        )
                      }
                      className="flex h-10 items-center gap-1.5 rounded-lg bg-success px-3 text-sm font-semibold text-background disabled:opacity-50"
                    >
                      <Check className="size-4" aria-hidden="true" /> Onayla
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        void askReason(`${r.userName} adlı üyenin "${r.itemName}" talebi reddedilecek ve ${kc(r.price)} iade edilecek. Sebebi üye görür.`, {
                          label: 'Red sebebi',
                          required: true,
                          initial: notes[r.id] ?? '',
                          confirm: 'Reddet ve iade et',
                          presets: MARKET_REJECT_REASONS,
                        }).then((note) => note !== null && onResolve(r.id, false, note))
                      }
                      className="flex h-10 items-center gap-1.5 rounded-lg border border-destructive/50 px-3 text-sm font-semibold text-destructive disabled:opacity-50"
                    >
                      <X className="size-4" aria-hidden="true" /> Reddet ve iade et
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {r.status === 'onaylandi' ? 'Onaylandı' : 'Reddedildi (KC iade edildi)'}
                  {r.note && ` · ${r.note}`}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ProductForm({ formId, value, sponsors, onSave }: { formId: string; value: ProductInput; sponsors: SponsorOption[]; onSave: (v: ProductInput) => void }) {
  const [v, setV] = useState(value)
  const set = <K extends keyof ProductInput>(k: K, x: ProductInput[K]) => setV((p) => ({ ...p, [k]: x }))
  const sponsor = v.kind === 'sponsor'
  const auto = !sponsor && v.deliveryMode === 'auto'
  const reward = rewardDef(v.rewardKind)
  const label = 'flex flex-col gap-1 text-xs text-muted-foreground'

  function setKind(kind: ProductInput['kind']) {
    setV((p) =>
      kind === 'sponsor'
        ? { ...p, kind, type: 'SPONSOR BONUSU', needsUsername: true, deliveryMode: 'manual', rewardKind: 'none', rewardAmount: 0 }
        : { ...p, kind, type: p.type === 'SPONSOR BONUSU' ? 'HEDİYE' : p.type, sponsorId: null, sponsorName: null, needsUsername: false },
    )
  }

  return (
    <form
      id={formId}
      data-no-guard=""
      onSubmit={(e) => {
        e.preventDefault()
        onSave(v)
      }}
      className="grid gap-3 sm:grid-cols-2"
    >
      <label className={label}>
        Tür
        {v.id ? (
          <span className="flex h-10 items-center rounded-lg border border-border bg-secondary px-3 text-sm text-foreground">
            {sponsor ? 'Sponsor bonusu' : 'Site içi ürün'}
          </span>
        ) : (
          <select name="kind" value={v.kind} onChange={(e) => setKind(e.target.value === 'sponsor' ? 'sponsor' : 'alkanka')} className={field}>
            <option value="sponsor">Sponsor bonusu</option>
            <option value="alkanka">Site içi ürün</option>
          </select>
        )}
      </label>
      {sponsor ? (
        <label className={label}>
          Sponsor site
          <select
            name="sponsor"
            required
            value={v.sponsorId ?? ''}
            onChange={(e) => {
              const s = sponsors.find((x) => x.id === e.target.value)
              setV((p) => ({ ...p, sponsorId: s?.id ?? null, sponsorName: s?.name ?? null }))
            }}
            className={field}
          >
            <option value="">{sponsors.length ? 'Seç' : 'Kayıtlı sponsor yok, önce sponsor ekle.'}</option>
            {sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      ) : (
        <label className={label}>
          Etiket
          <input name="type" value={v.type} onChange={(e) => set('type', e.target.value)} className={field} placeholder="ROZET, HEDİYE, EKSTRA HAK..." />
        </label>
      )}
      <label className={cn(label, 'sm:col-span-2')}>
        Ürün / bonus adı
        <input name="name" required value={v.name} onChange={(e) => set('name', e.target.value)} className={field} placeholder="Örn: 500 TL deneme bonusu" />
      </label>
      <label className={cn(label, 'sm:col-span-2')}>
        Açıklama
        <textarea name="description" value={v.description} onChange={(e) => set('description', e.target.value)} rows={2} className={cn(field, 'h-auto py-2')} />
      </label>
      {(
        [
          ['price', 'Fiyat (KC)'],
          ['perUser', 'Kişi başı en fazla'],
          ['stock', 'Kalan stok'],
          ['total', 'Toplam stok'],
        ] as const
      ).map(([k, text]) => (
        <label key={k} className={label}>
          {text}
          <input name={k} type="number" min={k === 'price' || k === 'perUser' ? 1 : 0} value={v[k]} onChange={(e) => set(k, Number(e.target.value))} className={field} />
        </label>
      ))}

      <fieldset className="flex flex-col gap-2 rounded-xl border border-border p-3 sm:col-span-2">
        <legend className="px-1 text-xs font-semibold text-foreground">Teslim</legend>
        {sponsor ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Sponsor bonusu sponsor sitede yüklendiği için her zaman elle teslim edilir: talep Talepler sekmesine düşer, bonusu yükleyince onaylarsın.
          </p>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['auto', 'Otomatik', 'Satın alınca ödül hesaba kendiliğinden eklenir. Talep kuyruğuna düşmez.'],
                  ['manual', 'Elle', 'Talep kuyruğa düşer. Ödülü teslim edince Talepler sekmesinden onaylarsın.'],
                ] as const
              ).map(([mode, title, text]) => (
                <label
                  key={mode}
                  className={cn(
                    'flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed',
                    v.deliveryMode === mode ? 'border-primary bg-primary/10' : 'border-border',
                  )}
                >
                  <input
                    type="radio"
                    name="deliveryMode"
                    value={mode}
                    checked={v.deliveryMode === mode}
                    onChange={() =>
                      setV((p) => (mode === 'auto' ? { ...p, deliveryMode: 'auto', rewardKind: p.rewardKind === 'none' ? 'cark' : p.rewardKind, rewardAmount: p.rewardAmount || 1 } : { ...p, deliveryMode: 'manual' }))
                    }
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">{title}</span>
                    <span className="text-muted-foreground">{text}</span>
                  </span>
                </label>
              ))}
            </div>
            {auto && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={label}>
                  Hesaba ne eklensin
                  <select name="rewardKind" value={v.rewardKind} onChange={(e) => set('rewardKind', e.target.value as ProductInput['rewardKind'])} className={field}>
                    {REWARD_KINDS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </label>
                <label className={label}>
                  {`Miktar (en fazla ${(reward?.max ?? 100).toLocaleString('tr-TR')})`}
                  <input name="rewardAmount" type="number" min={1} max={reward?.max ?? 100} value={v.rewardAmount} onChange={(e) => set('rewardAmount', Number(e.target.value))} className={field} />
                </label>
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
                  {rewardText(v.rewardKind, v.rewardAmount)
                    ? `Üye satın alınca hesabına ${rewardText(v.rewardKind, v.rewardAmount)} eklenir.`
                    : 'Ödül türünü ve miktarını seç.'}
                  {v.rewardKind === 'kc' && v.rewardAmount >= v.price && ' Dikkat: ödül fiyattan düşük değil, üye bu üründen kâr eder. Kişi başı sınırı ve stoku buna göre ayarla.'}
                </p>
              </div>
            )}
            {!auto && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Rozet, çerçeve, fiziksel hediye gibi sitenin kendiliğinden veremediği ödüller elle teslim edilir.
              </p>
            )}
          </>
        )}
      </fieldset>

      <div className={cn(label, 'sm:col-span-2')}>
        Görsel
        <ImageField value={v.image} onChange={(url) => set('image', url)} uploadId="market" placeholder="/images/tile-market.png veya https://..." />
      </div>
      <label className={cn(label, 'sm:col-span-2')}>
        Teslimat notu (üye ürün ayrıntısında görür)
        <input name="delivery" value={v.delivery} onChange={(e) => set('delivery', e.target.value)} className={field} />
      </label>
      <label className={cn(label, 'sm:col-span-2')}>
        Kurallar (her satır bir kural)
        <textarea name="rules" value={v.rules.join('\n')} onChange={(e) => set('rules', e.target.value.split('\n'))} rows={3} className={cn(field, 'h-auto py-2')} />
      </label>
      <div className="flex flex-col gap-2 text-sm text-foreground sm:col-span-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="needsUsername" checked={v.needsUsername || sponsor} disabled={sponsor} onChange={(e) => set('needsUsername', e.target.checked)} />
          Satın alırken kullanıcı adı sor
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" checked={v.active} onChange={(e) => set('active', e.target.checked)} />
          Markette göster
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="featured" checked={v.featured} onChange={(e) => set('featured', e.target.checked)} />
          Öne çıkar (market sayfasının üstünde görünür)
        </label>
      </div>
    </form>
  )
}
