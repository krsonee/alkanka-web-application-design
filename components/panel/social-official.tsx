'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, Copy, ExternalLink, Link2, Loader2, Unlink } from 'lucide-react'
import { askConfirm } from '@/components/panel/confirm-dialog'
import { disconnectOfficialAction, saveOfficialAppAction } from '@/app/panel/social-official-actions'
import {
  OFFICIAL_LABEL,
  OFFICIAL_SETUP,
  officialRedirectPath,
  officialStartPath,
  type OfficialView,
} from '@/lib/social-official-shared'
import { cn } from '@/lib/utils'

const input = 'w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none'
const btn = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50'
const ghost = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary disabled:opacity-50'

const trDate = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })

export function SocialOfficial({ views }: { views: OfficialView[] }) {
  const params = useSearchParams()
  const connected = params.get('baglandi')
  const failed = params.get('hata')
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">
        <p className="font-semibold text-foreground">Resmi hesaplar</p>
        <p>
          Alkanka&apos;nın Instagram, YouTube ve X hesapları platformların kendi resmi giriş yoluyla bağlanır. Şifre
          istenmez, panele sadece platformun verdiği erişim anahtarı şifreli olarak kaydedilir. Bu bölümü sadece ana
          yönetici görür. Bağlamak tek başına hiçbir şey paylaşmaz; paylaşım sonraki adımda onay kuyruğuyla gelecek.
        </p>
      </div>
      {connected ? (
        <p role="status" className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-foreground">
          {OFFICIAL_LABEL[connected as keyof typeof OFFICIAL_LABEL] ?? 'Hesap'} bağlandı.
        </p>
      ) : null}
      {failed ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
          {failed}
        </p>
      ) : null}
      {views.map((view) => (
        <PlatformCard key={view.platform} view={view} />
      ))}
    </div>
  )
}

function PlatformCard({ view }: { view: OfficialView }) {
  const setup = OFFICIAL_SETUP[view.platform]
  const router = useRouter()
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null)
  const [clientId, setClientId] = useState('')
  const [secret, setSecret] = useState('')
  const [origin, setOrigin] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => setOrigin(window.location.origin), [])
  const redirect = origin ? `${origin}${officialRedirectPath(view.platform)}` : ''

  const save = () =>
    start(async () => {
      const r = await saveOfficialAppAction(view.platform, clientId, secret)
      setMsg(r)
      if (r.ok) {
        setSecret('')
        router.refresh()
      }
    })

  const disconnect = async () => {
    const yes = await askConfirm(
      `${OFFICIAL_LABEL[view.platform]} bağlantısı kesilsin mi? Panel bu hesaba artık paylaşım yapamaz; istediğin zaman yeniden bağlayabilirsin.`,
    )
    if (!yes) return
    start(async () => {
      const r = await disconnectOfficialAction(view.platform)
      setMsg(r)
      if (r.ok) router.refresh()
    })
  }

  const copy = async () => {
    await navigator.clipboard.writeText(redirect)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5" aria-label={OFFICIAL_LABEL[view.platform]}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base font-semibold text-foreground">{OFFICIAL_LABEL[view.platform]}</h3>
          {view.account ? (
            <p className="text-sm text-muted-foreground">
              Bağlı: <span className="font-semibold text-foreground">{view.account.name}</span>
              {view.connectedAt ? ` · ${trDate(view.connectedAt)}` : ''}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{view.hasApp ? 'Uygulama kayıtlı, hesap bağlı değil.' : 'Kurulmadı.'}</p>
          )}
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold',
            view.account ? 'bg-success/15 text-success' : 'bg-secondary text-muted-foreground',
          )}
        >
          {view.account ? 'Bağlı' : 'Bağlı değil'}
        </span>
      </div>

      {view.lastError && !view.account ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground">
          Son hata: {view.lastError}
        </p>
      ) : null}

      <details className="rounded-xl border border-border bg-background/40 p-4" open={!view.hasApp}>
        <summary className="cursor-pointer text-sm font-semibold text-foreground">Nasıl kurulur?</summary>
        <div className="mt-3 flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            {setup.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-foreground">Yönlendirme adresi (birebir yapıştır)</span>
            <div className="flex gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground">
                {redirect || '…'}
              </code>
              <button type="button" className={ghost} onClick={copy} disabled={!redirect} aria-label="Yönlendirme adresini kopyala">
                {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <span className="text-xs">Paneli hangi adresten açtıysan bağlamayı da aynı adresten yap; adres tutmazsa platform reddeder.</span>
          </div>
          <p>{setup.note}</p>
          <a href={setup.console} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary">
            {setup.consoleLabel} <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
      </details>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="font-semibold text-foreground">{setup.idLabel}</span>
          <input
            className={input}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={view.clientIdHint ? `Kayıtlı: ${view.clientIdHint}` : 'Yapıştır'}
            autoComplete="off"
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="font-semibold text-foreground">{setup.secretLabel}</span>
          <input
            className={input}
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={view.hasApp ? 'Kayıtlı (değiştirmek için yeniden gir)' : 'Yapıştır'}
            autoComplete="new-password"
          />
        </label>
      </div>
      {view.hasApp && clientId === '' ? (
        <p className="text-xs text-muted-foreground">Anahtarı değiştirmek için kimliği ve gizli anahtarı birlikte yeniden gir. Başka bir uygulamanın kimliği girilirse mevcut bağlantı kesilir.</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={save} disabled={pending || !clientId.trim() || (!view.hasApp && !secret.trim())}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Kaydet
        </button>
        {view.hasApp ? (
          <a href={officialStartPath(view.platform)} className={ghost}>
            <Link2 className="size-4" aria-hidden />
            {view.account ? 'Yeniden bağla' : 'Hesabı bağla'}
          </a>
        ) : null}
        {view.account ? (
          <button type="button" className={ghost} onClick={disconnect} disabled={pending}>
            <Unlink className="size-4" aria-hidden />
            Bağlantıyı kes
          </button>
        ) : null}
        {msg ? (
          <span role="status" className={cn('text-sm', msg.ok ? 'text-success' : 'text-destructive')}>
            {msg.message}
          </span>
        ) : null}
      </div>
    </section>
  )
}
