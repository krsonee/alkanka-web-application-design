'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import {
  blastAudienceSize,
  cancelBlastAction,
  deleteBlastTemplateAction,
  saveBlastTemplateAction,
  sendBlast,
  sendBlastTestAction,
  setBlastLimitAction,
  tournamentMailAction,
} from '@/app/panel/mail-blast-actions'
import {
  BLAST_PRESETS,
  BLAST_TAGS,
  STATUS_TEXT,
  fillBlast,
  type BlastAudience,
  type BlastItem,
  type BlastOverview,
  type BlastResult,
  type BlastTemplate,
} from '@/lib/mail-blast-shared'

type TournamentOption = { id: number; title: string; status: string }

const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary'
const btn = 'inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50'
const primary = `${btn} bg-primary text-primary-foreground`
const ghost = `${btn} border border-border text-foreground hover:bg-secondary`
const when = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

function Notice({ result }: { result: BlastResult | null }) {
  if (!result) return null
  return (
    <p role="status" className={`text-sm ${result.ok ? 'text-success' : 'text-destructive'}`}>
      {result.ok ? result.message : result.error}
    </p>
  )
}

export function MailBlast({
  overview,
  blasts,
  templates,
  tournaments,
  smtpReady,
}: {
  overview: BlastOverview
  blasts: BlastItem[]
  templates: BlastTemplate[]
  tournaments: TournamentOption[]
  smtpReady: boolean
}) {
  const [subject, setSubject] = useState(BLAST_PRESETS[0].subject)
  const [html, setHtml] = useState(BLAST_PRESETS[0].html)
  const [presetKey, setPresetKey] = useState(`p:${BLAST_PRESETS[0].key}`)
  const fillKind = presetKey === 'p:turnuva-sonuc' ? 'sonuc' : presetKey === 'p:turnuva-basladi' ? 'basladi' : 'acilis'
  const [audience, setAudience] = useState<BlastAudience>('verified')
  const [ref, setRef] = useState<number | null>(tournaments[0]?.id ?? null)
  const [size, setSize] = useState<number | null>(overview.reachable)
  const [at, setAt] = useState('')
  const [testTo, setTestTo] = useState('')
  const [title, setTitle] = useState('')
  const [limit, setLimit] = useState(String(overview.dailyLimit))
  const [result, setResult] = useState<BlastResult | null>(null)
  const [pending, start] = useTransition()

  useEffect(() => {
    let live = true
    if (audience === 'verified') setSize(overview.reachable)
    else {
      setSize(null)
      if (ref) blastAudienceSize('tournament', ref).then((n) => live && setSize(n))
      else setSize(0)
    }
    return () => {
      live = false
    }
  }, [audience, ref, overview.reachable])

  const preview = useMemo(() => fillBlast(html, { ad: 'ornekuye', site: 'https://alkanka.com', iptal: '#' }), [html])
  const label = audience === 'verified' ? 'Onaylı üyeler' : `Turnuva: ${tournaments.find((t) => t.id === ref)?.title ?? ''}`

  const run = (fn: () => Promise<BlastResult>) => start(async () => setResult(await fn()))

  const loadPreset = (key: string) => {
    setPresetKey(key)
    if (key.startsWith('p:')) {
      const p = BLAST_PRESETS.find((x) => x.key === key.slice(2))
      if (p) {
        setSubject(p.subject)
        setHtml(p.html)
        setTitle('')
      }
    } else if (key.startsWith('t:')) {
      const t = templates.find((x) => x.id === Number(key.slice(2)))
      if (t) {
        setSubject(t.subject)
        setHtml(t.html)
        setTitle(t.title)
      }
    }
  }

  const fromTournament = (id: number) =>
    start(async () => {
      const draft = await tournamentMailAction(id, fillKind)
      if (!draft) return setResult({ ok: false, error: 'Turnuva bulunamadı.' })
      if ('error' in draft) return setResult({ ok: false, error: draft.error })
      setSubject(draft.subject)
      setHtml(draft.html)
      const what = fillKind === 'sonuc' ? 'Turnuvanın sonucu' : fillKind === 'basladi' ? 'Devam eden turnuvanın bilgileri' : 'Turnuva bilgileri'
      setResult({ ok: true, message: `${what} maile yazıldı. Göndermeden önce kontrol et.` })
    })

  const left = Math.max(0, overview.dailyLimit - overview.sentToday)

  return (
    <div className="flex flex-col gap-6">
      {!smtpReady && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          Mail sunucusu (SMTP) ayarlı değil. Toplu mail gönderilemez.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Mail alabilecek üye', overview.reachable],
          ['Listeden çıkan', overview.optedOut],
          ['Bugün gönderilen', overview.sentToday],
          ['Bugün kalan hak', left],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-foreground">{Number(v).toLocaleString('tr-TR')}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
        <h3 className="font-semibold text-foreground">Yeni toplu mail</h3>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Şablon</span>
            <select className={field} defaultValue="p:turnuva" onChange={(e) => loadPreset(e.target.value)}>
              <optgroup label="Hazır şablonlar">
                {BLAST_PRESETS.map((p) => (
                  <option key={p.key} value={`p:${p.key}`}>
                    {p.title}
                  </option>
                ))}
              </optgroup>
              {templates.length > 0 && (
                <optgroup label="Kaydettiğin şablonlar">
                  {templates.map((t) => (
                    <option key={t.id} value={`t:${t.id}`}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{fillKind === 'sonuc'
                ? 'Turnuvadan doldur (sonuç, bitmiş turnuva)'
                : fillKind === 'basladi'
                  ? 'Turnuvadan doldur (devam eden turnuva)'
                  : 'Turnuvadan doldur'}</span>
            <select className={field} value="" onChange={(e) => e.target.value && fromTournament(Number(e.target.value))} disabled={!tournaments.length}>
              <option value="">{tournaments.length ? 'Turnuva seç' : 'Turnuva yok'}</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} {t.title}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Konu</span>
          <input className={field} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>

        <div className="grid gap-4 lg:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Mail içeriği (HTML)</span>
            <textarea className={`${field} min-h-80 font-mono text-xs leading-relaxed`} value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false} />
            <span className="text-xs leading-relaxed text-muted-foreground">
              {BLAST_TAGS.map((t) => (
                <span key={t.tag} className="mr-3 inline-block">
                  <code className="text-foreground">{t.tag}</code> {t.hint}
                </span>
              ))}
            </span>
          </label>
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Önizleme</span>
            <iframe title="Mail önizlemesi" srcDoc={preview} sandbox="" className="min-h-80 w-full flex-1 rounded-lg border border-border bg-background" />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Şablon adı</span>
            <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn. Hafta sonu turnuvası" />
          </label>
          <button type="button" className={ghost} disabled={pending} onClick={() => run(() => saveBlastTemplateAction({ title, subject, html }))}>
            Şablon olarak kaydet
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Önce kendine dene</span>
            <input className={field} type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="senin@mailin.com" />
          </label>
          <button type="button" className={ghost} disabled={pending || !smtpReady} onClick={() => run(() => sendBlastTestAction({ to: testTo, subject, html }))}>
            Deneme maili gönder
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Kime</span>
            <select className={field} value={audience} onChange={(e) => setAudience(e.target.value as BlastAudience)}>
              <option value="verified">Mailini onaylamış bütün üyeler</option>
              <option value="tournament" disabled={!tournaments.length}>
                Bir turnuvanın katılımcıları
              </option>
            </select>
          </label>
          {audience === 'tournament' && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">Turnuva</span>
              <select className={field} value={ref ?? ''} onChange={(e) => setRef(Number(e.target.value))}>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    #{t.id} {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Ne zaman (Türkiye saati, boş = hemen)</span>
            <input className={field} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={primary}
            disabled={pending || !smtpReady || !size}
            onClick={() => {
              if (!confirm(`${size} kişiye "${subject}" maili ${at ? 'zamanlansın' : 'şimdi gönderilsin'} mi?`)) return
              run(() => sendBlast({ subject, html, audience, ref, label, at }))
            }}
          >
            {at ? 'Zamanla' : 'Şimdi gönder'}
          </button>
          <span className="text-sm text-muted-foreground">{size === null ? 'Sayılıyor...' : `${size.toLocaleString('tr-TR')} kişiye gidecek`}</span>
        </div>
        <Notice result={result} />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <h3 className="font-semibold text-foreground">Gönderimler</h3>
        {blasts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Henüz toplu mail gönderilmedi.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {blasts.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{b.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.audienceLabel} · {when.format(new Date(b.sendAt))} · {b.createdBy || 'panel'}
                  </p>
                </div>
                <span className="tabular-nums text-muted-foreground">
                  {b.status === 'waiting' ? '—' : `${b.sent}/${b.total}`}
                  {b.failed > 0 && <span className="text-destructive"> · {b.failed} hata</span>}
                </span>
                <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-foreground">{STATUS_TEXT[b.status]}</span>
                {(b.status === 'waiting' || b.status === 'sending') && (
                  <button type="button" className="text-xs text-destructive underline" disabled={pending} onClick={() => run(() => cancelBlastAction(b.id))}>
                    Durdur
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <h3 className="font-semibold text-foreground">Kaydettiğin şablonlar</h3>
          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">Kayıtlı şablon yok.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {templates.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate text-foreground">{t.title}</span>
                  <button type="button" className="text-xs underline" onClick={() => loadPreset(`t:${t.id}`)}>
                    Aç
                  </button>
                  <button
                    type="button"
                    className="text-xs text-destructive underline"
                    disabled={pending}
                    onClick={() => confirm(`"${t.title}" silinsin mi?`) && run(() => deleteBlastTemplateAction(t.id))}
                  >
                    Sil
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <h3 className="font-semibold text-foreground">Günlük gönderim sınırı</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Türkiye saatiyle bir günde bütün toplu maillerden en fazla bu kadar gider; kalanlar ertesi gün kendiliğinden devam eder. Mail sağlayıcının günlük kotasından yüksek yazma.
          </p>
          <div className="flex gap-2">
            <input className={field} type="number" min={1} max={50000} value={limit} onChange={(e) => setLimit(e.target.value)} />
            <button type="button" className={ghost} disabled={pending} onClick={() => run(() => setBlastLimitAction(Number(limit)))}>
              Kaydet
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
