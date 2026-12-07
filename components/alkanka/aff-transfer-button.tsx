'use client'

import { useEffect, useState, useTransition } from 'react'
import useSWR from 'swr'
import { Handshake, Send, X } from 'lucide-react'
import { startTransfer, transferOptions } from '@/app/actions/aff-transfer'
import { useEscape } from '@/lib/use-escape'

const OPEN_EVENT = 'alk:aff-transfer-open'

function useTransferOptions() {
  return useSWR('aff-transfer-options', () => transferOptions(), { revalidateOnFocus: false })
}

/** Row in the account menu, right above "Mesajlarım". Opens the dialog mounted in the site layout. */
export function AffTransferMenuItem({ onPick }: { onPick: () => void }) {
  const { data } = useTransferOptions()
  if (!data?.enabled) return null
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onPick()
        window.dispatchEvent(new Event(OPEN_EVENT))
      }}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      <Handshake className="size-4 text-primary" aria-hidden="true" />
      <span className="flex-1">Affiliate&apos;ini taşı</span>
    </button>
  )
}

export function AffTransferButton() {
  const [open, setOpen] = useState(false)
  const { data } = useTransferOptions()
  useEscape(open, () => setOpen(false))

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, show)
    return () => window.removeEventListener(OPEN_EVENT, show)
  }, [])

  if (!data?.enabled) return null

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 p-3 sm:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="aff-transfer-title"
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-border bg-card p-5 pb-[calc(1.25rem+var(--safe-bottom))] text-foreground shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="aff-transfer-title" className="text-balance text-lg font-semibold">Affiliate taşıma</h2>
              <button type="button" onClick={() => setOpen(false)} className="inline-flex size-9 items-center justify-center rounded-full border border-border" aria-label="Kapat">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{data.intro}</p>
            {data.member ? <TransferForm sponsors={data.sponsors} /> : <GuestNote botLink={data.botLink} />}
          </div>
        </div>
      )}
    </>
  )
}

function GuestNote({ botLink }: { botLink: string | null }) {
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5 text-sm leading-relaxed text-foreground">
        <li>1. Destek botunu aç, <strong>Başlat</strong>&apos;a bas.</li>
        <li>2. Sponsor siteyi seç, oradaki kullanıcı adını yaz.</li>
        <li>3. Ekibimiz sponsora iletir; taşıma bitince bot sana haber verir.</li>
      </ol>
      {botLink ? (
        <a href={botLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <Send className="size-4" aria-hidden="true" />
          Destek botunda başlat
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">Destek botu şu an kapalı. Biraz sonra tekrar dene.</p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Giriş yapmadan da talep gönderebilirsin. Taşıma hediyesi KC olarak verildiği için sadece Alkanka üyeliğiyle gönderilen taleplere yüklenir:{' '}
        <a href="#giris" className="font-semibold text-foreground underline underline-offset-2">giriş yap</a>.
      </p>
    </div>
  )
}

function TransferForm({ sponsors }: { sponsors: string[] }) {
  const [sponsor, setSponsor] = useState(sponsors[0] ?? '')
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [link, setLink] = useState('')
  const [pending, start] = useTransition()

  if (!sponsors.length) return <p className="text-sm text-muted-foreground">Şu an taşıma yapılabilecek sponsor site yok.</p>

  if (link) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-foreground">
          Talebin hazır. Son adım: destek botunu açıp <strong>Başlat</strong>&apos;a bas. Talebin &quot;Affiliate taşımak istiyorum&quot; notuyla ekibimize gider, taşıma tamamlanınca bot sana haber verir.
        </p>
        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <Send className="size-4" aria-hidden="true" />
          Destek botunda gönder
        </a>
        <p className="text-xs text-muted-foreground">Bağlantı 2 saat geçerli.</p>
      </div>
    )
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        setError('')
        start(async () => {
          const r = await startTransfer(sponsor, username)
          if (r.ok) setLink(r.link)
          else setError(r.message)
        })
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Sponsor site
        <select value={sponsor} onChange={(e) => setSponsor(e.target.value)} className="h-11 rounded-lg border border-border bg-background px-3 text-sm font-normal text-foreground">
          {sponsors.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Sponsor sitedeki kullanıcı adın
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Örn. kanka34"
          className="h-11 rounded-lg border border-border bg-background px-3 text-sm font-normal text-foreground"
        />
        <span className="text-xs font-normal text-muted-foreground">Sadece kullanıcı adı. Şifreni ya da e-postanı asla yazma.</span>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={pending || username.trim().length < 2} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        {pending ? 'Hazırlanıyor…' : 'Affiliate taşımak istiyorum'}
      </button>
    </form>
  )
}
