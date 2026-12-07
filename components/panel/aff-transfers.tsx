'use client'

import { useState, useTransition } from 'react'
import useSWR from 'swr'
import { Check, Copy, Search, Send, X } from 'lucide-react'
import { transferBoardAction, transferSettingsAction, transferStatusAction } from '@/app/panel/aff-transfer-actions'
import {
  DEFAULT_CANCEL_TEXT,
  MAX_TRANSFER_GIFT,
  TRANSFER_PER_ROW_MAX,
  TRANSFER_STATUS_TR,
  TRANSFER_TEXTS,
  sponsorLine,
  type TransferButton,
  type TransferFilter,
  type TransferRow,
  type TransferSettings,
  type TransferTextKey,
} from '@/lib/aff-transfer-shared'
import { EmojiPicker } from '@/components/panel/emoji-picker'
import { StylePicker } from '@/components/panel/tg-button-rows'
import { ButtonText } from '@/components/panel/tg-support-menu'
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
      {data && <SettingsCard key={JSON.stringify(data.settings)} initial={data.settings} sponsors={data.sponsors} owner={owner} onSaved={(n) => { setNotice(n); mutate() }} />}

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">Nasıl işler, kim onaylar?</h3>
        <ol className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
          <li><strong className="text-foreground">1. Üye talep açar.</strong> Sitede sol alttaki &quot;İlk yardım&quot; düğmesinden ya da destek botunda /start → &quot;Affiliate taşıma&quot; butonundan sponsor siteyi seçer ve o sitedeki kullanıcı adını yazar. Giriş yapmamış biri de talep açabilir.</li>
          <li><strong className="text-foreground">2. Talep yetkililere düşer.</strong> &quot;Affiliate taşımak istiyorum&quot; notuyla destek biletine dönüşür ve o sponsorun destek grubuna (yoksa genel yetkili grubuna) gider. Aynı talep aşağıdaki listede de görünür.</li>
          <li><strong className="text-foreground">3. Yetkili sponsora iletir.</strong> Kim onaylar: o sponsorun destek grubundaki yetkililer (Telegram&apos;da biletteki &quot;Üstlen&quot; düğmesi) ya da panelde Telegram moderasyon yetkisi olan personel (&quot;Kopyala&quot; ile satırı sponsora yapıştırıp &quot;Sponsora ilettim&quot;e basar).</li>
          <li><strong className="text-foreground">4. Sponsor taşıyınca kapatılır.</strong> Sponsor hesabı Alkanka affiliate&apos;ine geçirdiğini söyleyince &quot;Taşındı&quot; (Telegram&apos;da &quot;Çözüldü&quot;) denir. Üyeye bottan haber gider; talep Alkanka üyeliğiyle açıldıysa yukarıdaki hediye bir kez yüklenir. Olmadıysa &quot;Reddet&quot; ile neden yazılır, neden üyeye gider.</li>
        </ol>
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

function BotLook({
  cfg,
  setCfg,
  sponsors,
  owner,
}: {
  cfg: TransferSettings
  setCfg: (c: TransferSettings) => void
  sponsors: string[]
  owner: boolean
}) {
  const editSponsor = (name: string, patch: Partial<TransferButton>) => {
    const next = { ...(cfg.sponsors[name] ?? {}), ...patch }
    setCfg({ ...cfg, sponsors: { ...cfg.sponsors, [name]: next } })
  }
  const setText = (key: TransferTextKey, value: string) => setCfg({ ...cfg, texts: { ...cfg.texts, [key]: value } })

  return (
    <fieldset disabled={!owner} className="flex flex-col gap-4 rounded-lg border border-border p-3">
      <legend className="px-1 text-xs font-semibold text-foreground">Botta üyenin gördüğü düğmeler ve mesajlar</legend>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Üye /start menüsünde &quot;Affiliate taşıma&quot;ya basınca bot önce sponsor düğmelerini, sonra bu mesajları gönderir. Her düğmenin yazısını, rengini ve premium emojisini değiştirebilir, düğmeyi gizleyebilirsin. /start menüsündeki &quot;Affiliate taşıma&quot; düğmesinin kendisi Botlar → Destek menüsü bölümünden düzenlenir.
      </p>

      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold text-foreground">Sponsor düğmeleri</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-foreground">
            Bir satırda kaç düğme
            <select
              value={cfg.perRow}
              onChange={(e) => setCfg({ ...cfg, perRow: Number(e.target.value) })}
              className="h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            >
              {Array.from({ length: TRANSFER_PER_ROW_MAX }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <StylePicker label="Sponsor düğmelerinin genel rengi" value={cfg.sponsorStyle} onChange={(sponsorStyle) => setCfg({ ...cfg, sponsorStyle })} />
        </div>
        {sponsors.length ? (
          <ul className="flex flex-col gap-2">
            {sponsors.map((name) => {
              const own = cfg.sponsors[name] ?? {}
              return (
                <li key={name} className="flex flex-col gap-2 rounded-lg border border-border bg-background p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">{name}</span>
                    <label className="flex items-center gap-2 text-xs text-foreground">
                      <input type="checkbox" checked={!own.hidden} onChange={(e) => editSponsor(name, { hidden: !e.target.checked })} className="size-4" />
                      Göster
                    </label>
                  </div>
                  <ButtonText
                    label={`${name} düğmesinin yazısı`}
                    value={own.text ?? ''}
                    placeholder={name}
                    onChange={(text) => editSponsor(name, { text: text || undefined })}
                    emoji={own.emoji}
                    onEmoji={(emoji) => editSponsor(name, { emoji })}
                  />
                  <StylePicker label="Bu düğmenin rengi (boşsa genel renk)" value={own.style} onChange={(style) => editSponsor(name, { style })} />
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Sponsor yok. Sponsorlar listesinden ya da sponsor destek grubundan eklenir.</p>
        )}
      </div>

      <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">Vazgeç düğmesi</span>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input type="checkbox" checked={!cfg.cancel.hidden} onChange={(e) => setCfg({ ...cfg, cancel: { ...cfg.cancel, hidden: !e.target.checked } })} className="size-4" />
            Göster
          </label>
        </div>
        <ButtonText
          label="Vazgeç düğmesinin yazısı"
          value={cfg.cancel.text ?? ''}
          placeholder={DEFAULT_CANCEL_TEXT}
          onChange={(text) => setCfg({ ...cfg, cancel: { ...cfg.cancel, text: text || undefined } })}
          emoji={cfg.cancel.emoji}
          onEmoji={(emoji) => setCfg({ ...cfg, cancel: { ...cfg.cancel, emoji } })}
        />
        <StylePicker label="Rengi" value={cfg.cancel.style} onChange={(style) => setCfg({ ...cfg, cancel: { ...cfg.cancel, style } })} />
      </div>

      <div className="flex flex-col gap-3">
        <div>
          <p className="text-xs font-semibold text-foreground">Bot mesajları</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Boş bırakılan mesaj hazır metinle gider. Yazıya {'{sponsor}'} (seçilen site), {'{kullanici}'} (yazılan kullanıcı adı) ve {'{no}'} (talep numarası) koyabilirsin.
          </p>
        </div>
        {TRANSFER_TEXTS.map((t) => {
          const value = cfg.texts[t.key] ?? ''
          return (
            <label key={t.key} className="flex flex-col gap-1 text-xs font-semibold text-foreground">
              <span className="flex items-center justify-between gap-2">
                {t.label}
                <EmojiPicker label={`${t.label}: emoji ekle`} onPick={(e) => setText(t.key, `${value || t.text}${e}`.slice(0, t.max))} />
              </span>
              <textarea
                value={value}
                placeholder={t.text}
                maxLength={t.max}
                onChange={(e) => setText(t.key, e.target.value)}
                className="min-h-14 rounded-lg border border-border bg-card p-2 text-sm font-normal text-foreground"
              />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function SettingsCard({ initial, sponsors, owner, onSaved }: { initial: TransferSettings; sponsors: string[]; owner: boolean; onSaved: (n: { ok: boolean; message: string }) => void }) {
  const [cfg, setCfg] = useState(initial)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(cfg) !== JSON.stringify(initial)

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">Affiliate taşımayı aç / kapat</h3>
          <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
            {initial.enabled
              ? 'Şu an AÇIK: sitede sol altta "İlk yardım" düğmesi ve destek botunun /start menüsünde "Affiliate taşıma" butonu görünüyor.'
              : 'Şu an KAPALI: sitede "İlk yardım" düğmesi ve botta "Affiliate taşıma" butonu görünmüyor. Açmak için kutuyu işaretleyip Kaydet\'e bas.'}
            {owner ? '' : ' Bu ayarları sadece ana yönetici değiştirebilir.'}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${initial.enabled ? 'border-success/40 bg-success/10 text-success' : 'border-border text-muted-foreground'}`}>
          {initial.enabled ? 'Açık' : 'Kapalı'}
        </span>
      </div>
      <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm font-semibold text-foreground">
        <input type="checkbox" disabled={!owner} checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} className="size-5" />
        Affiliate taşıma açık (sitede düğme + botta buton)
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
      <BotLook cfg={cfg} setCfg={setCfg} sponsors={sponsors} owner={owner} />
      <div className="flex flex-col gap-2">
        <div>
          <p className="text-xs font-semibold text-foreground">Taşıma hediyesi (KC, isteğe bağlı)</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Sponsor taşımayı yapınca üyeye verilecek coin. Taşımanın çalışması için şart değil; 0 = hediye yok. Sponsor başına en fazla {MAX_TRANSFER_GIFT.toLocaleString('tr-TR')} KC, sadece Alkanka üyeliğiyle açılan talepte ve &quot;Taşındı&quot; denince bir kez yüklenir.
          </p>
        </div>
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
