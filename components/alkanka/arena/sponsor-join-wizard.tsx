'use client'

import { useState, useTransition } from 'react'
import { createPortal } from 'react-dom'
import { Check, Clock, RefreshCw, Send, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useEscape } from '@/lib/use-escape'
import { confirmAdult } from '@/app/actions/age'
import { linkSponsorAccountAction } from '@/app/actions/growth'
import { startTransfer } from '@/app/actions/aff-transfer'
import { sponsorJoinSteps, type JoinSteps } from '@/app/actions/tournament-steps'
import type { TournamentSponsor } from '@/lib/tournaments-shared'

type StepKey = 'adult' | 'account' | 'transfer' | 'join'

/**
 * The next thing the member can do right now. Both requests (account and affiliate) can be filed back to back,
 * so a member waiting for the account approval is already sent on to the affiliate step.
 */
function currentStep(s: JoinSteps): StepKey | 'wait' {
  if (!s.adult) return 'adult'
  if (s.account === 'none') return 'account'
  if (s.transfer === 'none') return 'transfer'
  if (s.ready) return 'join'
  return 'wait'
}

const LABELS: Record<StepKey, string> = { adult: '18 yaş onayı', account: 'Hesabını bağla', transfer: 'Affiliate taşı', join: 'Turnuvaya katıl' }

function stepState(key: StepKey, s: JoinSteps): 'done' | 'wait' | 'todo' {
  if (key === 'adult') return s.adult ? 'done' : 'todo'
  if (key === 'account') return s.account === 'approved' ? 'done' : s.account === 'pending' ? 'wait' : 'todo'
  if (key === 'transfer') return s.transfer === 'moved' || s.transfer === 'off' ? 'done' : s.transfer === 'open' ? 'wait' : 'todo'
  return 'todo'
}

export function SponsorJoinWizard({
  sponsor,
  title,
  initial,
  onClose,
  onJoin,
  joining,
}: {
  sponsor: TournamentSponsor
  title: string
  initial: JoinSteps
  onClose: () => void
  onJoin: () => void
  joining: boolean
}) {
  const [steps, setSteps] = useState(initial)
  const [error, setError] = useState('')
  const [username, setUsername] = useState(initial.username ?? '')
  const [botLink, setBotLink] = useState('')
  const [pending, start] = useTransition()
  useEscape(true, onClose)

  const keys: StepKey[] = steps.transfer === 'off' ? ['adult', 'account', 'join'] : ['adult', 'account', 'transfer', 'join']
  const now = currentStep(steps)
  const doneCount = keys.filter((k) => k !== 'join' && stepState(k, steps) === 'done').length + (now === 'join' ? 1 : 0)

  const reload = () =>
    start(async () => {
      const next = await sponsorJoinSteps(sponsor.slug, sponsor.name)
      if (next) setSteps(next)
    })

  const run = (job: () => Promise<string | null>) => {
    setError('')
    start(async () => {
      const fail = await job()
      if (fail) {
        setError(fail)
        return
      }
      const next = await sponsorJoinSteps(sponsor.slug, sponsor.name)
      if (next) setSteps(next)
    })
  }

  const busy = pending || joining

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-background/80 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sponsor-join-title"
        className="flex max-h-[92dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-t-2xl border border-border bg-card p-5 pb-[calc(1.25rem+var(--safe-bottom))] sm:rounded-2xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Katılım adımları · {Math.min(doneCount, keys.length)}/{keys.length}
            </p>
            <h2 id="sponsor-join-title" className="text-balance text-lg font-bold text-foreground">
              {title}
            </h2>
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              {`Ödül ${sponsor.name} hesabına nakit yüklenir. Bu yüzden katılmadan önce ${sponsor.name} hesabın Alkanka'ya bağlı olmalı.`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground" aria-label="Kapat">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-1.5" aria-hidden="true">
          {keys.map((k) => (
            <span key={k} className={cn('h-1.5 flex-1 rounded-full', stepState(k, steps) === 'done' || (k === 'join' && now === 'join') ? 'bg-primary' : stepState(k, steps) === 'wait' ? 'bg-primary/40' : 'bg-secondary')} />
          ))}
        </div>

        <ol className="flex flex-col gap-2">
          {keys.map((k, i) => {
            const st = k === 'join' ? (now === 'join' ? 'todo' : 'later') : stepState(k, steps)
            const isNow = k === now
            return (
              <li key={k} className={cn('flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm', isNow ? 'border-primary bg-primary/10' : 'border-border')}>
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    st === 'done' ? 'bg-primary text-primary-foreground' : st === 'wait' ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {st === 'done' ? <Check className="size-4" aria-hidden="true" /> : st === 'wait' ? <Clock className="size-4" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn('flex-1 font-semibold', st === 'done' ? 'text-muted-foreground line-through' : 'text-foreground')}>{LABELS[k]}</span>
                <span className="text-xs text-muted-foreground">{st === 'done' ? 'Tamam' : st === 'wait' ? 'Onay bekliyor' : isNow ? 'Şimdi' : ''}</span>
              </li>
            )
          })}
        </ol>

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
          {now === 'adult' && (
            <>
              <p className="text-sm leading-relaxed text-foreground">Sponsor bölümü 18 yaşından büyük üyelere açık. Onayladığında bir daha sorulmaz.</p>
              <button type="button" disabled={busy} onClick={() => run(async () => ((await confirmAdult()).ok ? null : 'Onay kaydedilemedi, tekrar dene.'))} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
                {busy ? 'Kaydediliyor...' : '18 yaşından büyüğüm'}
              </button>
            </>
          )}

          {now === 'account' && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                const name = username.trim()
                if (!name) return setError(`${sponsor.name} kullanıcı adını yaz.`)
                run(async () => {
                  const r = await linkSponsorAccountAction(sponsor.slug, name)
                  return r.ok ? null : (r.error ?? 'Hesap bağlanamadı.')
                })
              }}
            >
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
                {`${sponsor.name} kullanıcı adın`}
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                  className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground"
                  placeholder="Sitedeki kullanıcı adın"
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">Ekip hesabı kontrol edip onaylar. Onayı beklerken bir sonraki adıma geçebilirsin.</p>
              <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
                {busy ? 'Gönderiliyor...' : 'Hesabımı bağla'}
              </button>
            </form>
          )}

          {now === 'transfer' &&
            (botLink ? (
              <>
                <p className="text-sm leading-relaxed text-foreground">
                  Talebin hazır. Destek botunu açıp <strong>Başlat</strong>&apos;a bas, talep ekibe gider. Gönderdikten sonra buraya dönüp &quot;Durumu yenile&quot;ye bas.
                </p>
                <a href={botLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">
                  <Send className="size-4" aria-hidden="true" />
                  Destek botunda gönder
                </a>
                <button type="button" disabled={busy} onClick={reload} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground disabled:opacity-60">
                  <RefreshCw className={cn('size-4', pending && 'animate-spin')} aria-hidden="true" />
                  Durumu yenile
                </button>
              </>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-foreground">
                  {`Son adım: ${sponsor.name} hesabını Alkanka affiliate hesabına taşıman gerekiyor. Talebi buradan hazırlarız, Telegram'daki destek botu ekibe iletir.`}
                </p>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
                  {`${sponsor.name} kullanıcı adın`}
                  <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground" />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('')
                    start(async () => {
                      const r = await startTransfer(sponsor.name, username.trim())
                      if (r.ok) setBotLink(r.link)
                      else setError(r.message)
                    })
                  }}
                  className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60"
                >
                  {busy ? 'Hazırlanıyor...' : 'Taşıma talebini hazırla'}
                </button>
              </>
            ))}

          {now === 'wait' && (
            <>
              <p className="text-sm leading-relaxed text-foreground">
                Senden istenen her şeyi yaptın. Ekip {steps.account === 'pending' ? 'hesabını' : ''}
                {steps.account === 'pending' && steps.transfer === 'open' ? ' ve ' : ''}
                {steps.transfer === 'open' ? 'affiliate taşımanı' : ''} onaylayınca bu pencereden turnuvaya katılabilirsin.
              </p>
              <button type="button" disabled={busy} onClick={reload} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground disabled:opacity-60">
                <RefreshCw className={cn('size-4', pending && 'animate-spin')} aria-hidden="true" />
                Durumu yenile
              </button>
            </>
          )}

          {now === 'join' && (
            <>
              <p className="text-sm leading-relaxed text-foreground">Hepsi tamam. Artık turnuvaya katılabilirsin.</p>
              <button type="button" disabled={busy} onClick={onJoin} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
                {joining ? 'Katılıyor...' : 'Turnuvaya katıl'}
              </button>
            </>
          )}

          {error && (
            <p className="text-sm font-semibold text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
