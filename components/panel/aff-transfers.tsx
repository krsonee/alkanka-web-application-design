'use client'

import { useState, useTransition } from 'react'
import useSWR from 'swr'
import { Check, Copy, Search, Send, X } from 'lucide-react'
import { transferBoardAction, transferSettingsAction, transferStatusAction } from '@/app/panel/aff-transfer-actions'
import { MAX_TRANSFER_GIFT, TRANSFER_STATUS_TR, sponsorLine, type TransferFilter, type TransferRow, type TransferSettings } from '@/lib/aff-transfer-shared'
import { TR_TZ } from '@/lib/tr-time'

const FILTERS: { id: TransferFilter; label: string }[] = [
  { id: 'open', label: 'Bekleyenler' },
  { id: 'moved', label: 'Taşınanlar' },
  { id: 'rejected', label: 'Reddedilenler' },
  { id: 'all', label: 'Hepsi' },
]

const STATUS_TONE: Record<TransferRow['status'], string> = {
  draft: 'border-border text-muted-foreground',
  new: 'border-primary/40 bg-primary/10 text-primary',
  sent: 'border-border bg-secondary text-foreground',
  moved: 'border-success/40 bg-success/10 text-success',
  rejected: 'border-destructive/40 bg-destructive/10 text-destructive',
}

const when = (iso: string) => new Date(iso).toLocaleString('tr-TR', { timeZone: TR_TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const btn = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50'

export function AffTransfers({ owner }: { owner: boolean }) {
  const [filter, setFilter] = useState<TransferFilter>('open')
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null)
  const { data, mutate, isLoading } = useSWR(['aff-transfers', filter, term], () => transferBoardAction(filter, term), { revalidateOnFocus: true })

  if (data === null) return <p className="text-sm text-muted-foreground">Bu ekran için Telegram moderasyon yetkisi gerekiyor.</p>

  const copyAll = async () => {
    const lines = (data?.rows ?? []).filter((r) => r.status === 'new' || r.status === 'sent').map(sponsorLine)
    if (!lines.length) return
    await navigator.clipboard.writeText(lines.join('\n')).catch(() => null)
    setNotice({ ok: true, message: `${lines.length} talep panoya kopyalandı. Sponsora yapıştırabilirsin.` })
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">Affiliate taşıma talepleri</h3>
        <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
          Üye sponsor siteyi ve oradaki kullanıcı adını seçer, talep destek botu üzerinden &quot;Affiliate taşımak istiyorum&quot; notuyla gelir ve sponsorun destek grubuna da düşer.
          Sponsora ilettiğinde &quot;Sponsora ilettim&quot;, sponsor hesabı taşıdığında &quot;Taşındı&quot; de: üyeye bottan haber gider ve ayarlıysa KC hediyesi aynı anda yüklenir.
          Telegram&apos;daki bilette &quot;Üstlen&quot; ve &quot;Çözüldü&quot; düğmeleri de aynı işi yapar.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Talep durumu" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const n = f.id === 'all' ? null : data?.counts[f.id]
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${filter === f.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}
              >
                {f.label}
                {n ? ` (${n})` : ''}
              </button>
            )
          })}
        </div>
        <form
          className="ml-auto flex min-w-0 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setTerm(q.trim())
          }}
        >
          <label className="sr-only" htmlFor="aff-search">Kullanıcı adı, sponsor ya da üye ara</label>
          <input
            id="aff-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kullanıcı adı, sponsor, üye"
            className="h-9 w-48 min-w-0 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
          />
          <button type="submit" className={`${btn} border-border text-foreground`}>
            <Search className="size-4" aria-hidden="true" />
            Ara
          </button>
        </form>
      </div>

      {notice && (
        <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${notice.ok ? 'border-success/40 text-success' : 'border-destructive/40 text-destructive'}`}>
          {notice.message}
        </p>
      )}

      {filter === 'open' && (data?.rows.length ?? 0) > 0 && (
        <button type="button" onClick={copyAll} className={`${btn} self-start border-border text-foreground`}>
          <Copy className="size-4" aria-hidden="true" />
          Bekleyenlerin hepsini sponsora gönderilecek şekilde kopyala
        </button>
      )}

      {isLoading && !data ? (
        <p className="text-sm text-muted-foreground">Yükleniyor...</p>
      ) : data?.rows.length ? (
        <ul className="flex flex-col gap-2">
          {data.rows.map((row) => (
            <TransferItem key={row.id} row={row} gifts={data.settings.gifts} onDone={(n) => { setNotice(n); mutate() }} />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Bu listede talep yok.</p>
      )}

      {data && <SettingsCard key={JSON.stringify(data.settings)} initial={data.settings} sponsors={data.sponsors} owner={owner} onSaved={(n) => { setNotice(n); mutate() }} />}
    </div>
  )
}

function TransferItem({ row, gifts, onDone }: { row: TransferRow; gifts: Record<string, number>; onDone: (n: { ok: boolean; message: string }) => void }) {
  const [pending, start] = useTransition()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const open = row.status === 'new' || row.status === 'sent'
  const gift = row.userId ? gifts[row.sponsor] ?? 0 : 0
  const act = (status: 'sent' | 'moved' | 'rejected', note = '') =>
    start(async () => {
      onDone(await transferStatusAction(row.id, status, note))
      setRejecting(false)
    })

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-semibold text-foreground">
            {row.sponsor} · <span className="font-mono">{row.siteUsername}</span>
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            #{row.id} · {when(row.createdAt)} · Üye: {row.memberName ?? 'bağlı üyelik yok'}
            {row.tgUsername ? ` · @${row.tgUsername}` : row.tgName ? ` · ${row.tgName}` : ''}
            {row.ticketId ? ` · Bilet #${row.ticketId}` : ''}
          </p>
          {(row.staff || row.note) && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {row.staff ? `${row.staff}` : ''}
              {row.note ? ` · ${row.note}` : ''}
              {row.giftKc ? ` · ${row.giftKc.toLocaleString('tr-TR')} KC hediye` : ''}
            </p>
          )}
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[row.status]}`}>{TRANSFER_STATUS_TR[row.status]}</span>
      </div>

      {open && !rejecting && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${btn} border-border text-foreground`} onClick={() => navigator.clipboard.writeText(sponsorLine(row)).catch(() => null)}>
            <Copy className="size-4" aria-hidden="true" />
            Kopyala
          </button>
          {row.status === 'new' && (
            <button type="button" disabled={pending} className={`${btn} border-border text-foreground`} onClick={() => act('sent')}>
              <Send className="size-4" aria-hidden="true" />
              Sponsora ilettim
            </button>
          )}
          <button type="button" disabled={pending} className={`${btn} border-success bg-success text-background`} onClick={() => act('moved')}>
            <Check className="size-4" aria-hidden="true" />
            Taşındı{gift ? ` (+${gift.toLocaleString('tr-TR')} KC)` : ''}
          </button>
          <button type="button" disabled={pending} className={`${btn} border-destructive/50 text-destructive`} onClick={() => setRejecting(true)}>
            <X className="size-4" aria-hidden="true" />
            Reddet
          </button>
        </div>
      )}

      {open && rejecting && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            act('rejected', reason)
          }}
        >
          <label htmlFor={`aff-reason-${row.id}`} className="text-xs font-semibold text-foreground">Red nedeni (üyeye gider)</label>
          <textarea
            id={`aff-reason-${row.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-16 rounded-lg border border-border bg-background p-2 text-sm text-foreground"
            placeholder="Örn. Sponsor bu kullanıcı adını bulamadı."
          />
          <div className="flex gap-2">
            <button type="submit" disabled={pending || reason.trim().length < 3} className={`${btn} border-destructive bg-destructive text-background`}>Reddet ve üyeye bildir</button>
            <button type="button" className={`${btn} border-border text-foreground`} onClick={() => setRejecting(false)}>Vazgeç</button>
          </div>
        </form>
      )}
    </li>
  )
}

function SettingsCard({ initial, sponsors, owner, onSaved }: { initial: TransferSettings; sponsors: string[]; owner: boolean; onSaved: (n: { ok: boolean; message: string }) => void }) {
  const [cfg, setCfg] = useState(initial)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(cfg) !== JSON.stringify(initial)

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Taşıma ayarları</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Kapalıyken sitedeki &quot;İlk yardım&quot; düğmesinde form görünmez ve destek botu menüsünde &quot;Affiliate taşıma&quot; butonu çıkmaz.
          Hediye sadece Alkanka üyeliği bağlı talepte ve &quot;Taşındı&quot; denince bir kez yüklenir. Sponsor başına en fazla {MAX_TRANSFER_GIFT.toLocaleString('tr-TR')} KC; 0 = hediye yok.
          {owner ? '' : ' Bu ayarları sadece ana yönetici değiştirebilir.'}
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" disabled={!owner} checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} className="size-4" />
        Affiliate taşıma açık
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">
        Üyeye gösterilen açıklama
        <textarea
          disabled={!owner}
          value={cfg.intro}
          onChange={(e) => setCfg({ ...cfg, intro: e.target.value })}
          className="min-h-16 rounded-lg border border-border bg-background p-2 text-sm font-normal text-foreground"
        />
      </label>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold text-foreground">Taşıma hediyesi (KC)</p>
        {sponsors.length ? (
          <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2">
            {sponsors.map((name) => (
              <label key={name} className="contents">
                <span className="self-center truncate text-sm text-foreground">{name}</span>
                <input
                  type="number"
                  min={0}
                  max={MAX_TRANSFER_GIFT}
                  inputMode="numeric"
                  disabled={!owner}
                  aria-label={`${name} taşıma hediyesi`}
                  value={cfg.gifts[name] ?? 0}
                  onChange={(e) => setCfg({ ...cfg, gifts: { ...cfg.gifts, [name]: Math.max(0, Math.min(MAX_TRANSFER_GIFT, Math.floor(Number(e.target.value) || 0))) } })}
                  className="h-9 rounded-lg border border-border bg-background px-2 text-right text-sm text-foreground"
                />
              </label>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Sponsor yok. Sponsorlar listesinden ya da sponsor destek grubundan eklenir.</p>
        )}
      </div>
      {owner && (
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={() => start(async () => onSaved(await transferSettingsAction(cfg)))}
          className={`${btn} self-start border-primary bg-primary text-primary-foreground`}
        >
          Kaydet
        </button>
      )}
    </section>
  )
}
