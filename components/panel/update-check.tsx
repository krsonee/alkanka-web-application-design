'use client'

import { useRef, useState } from 'react'
import { CircleCheck, ClipboardCheck, ImagePlus, Loader2, OctagonAlert, UserRoundCheck, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CHECK_IMAGES_MAX,
  CHECK_NOTE_MAX,
  CHECK_UPLOAD_MAX_BYTES,
  checkImageUrl,
  type CheckStatus,
  type TeamChecks,
  type UpdateCheck,
} from '@/lib/panel-update-checks-shared'

const timeFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
const showTime = (iso: string) => timeFormat.format(new Date(iso))

/** Staff side: required on every announcement, answers go to the owner only. */
export function StaffCheck({ updateId, mine, onSaved }: { updateId: string; mine?: UpdateCheck; onSaved: (c: UpdateCheck) => void }) {
  const [editing, setEditing] = useState(!mine)
  const [mode, setMode] = useState<CheckStatus | null>(mine?.status === 'issue' ? 'issue' : null)
  const [note, setNote] = useState(mine?.status === 'issue' ? mine.note : '')
  const [files, setFiles] = useState<File[]>([])
  const [keepOld, setKeepOld] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const oldCount = mine?.status === 'issue' ? mine.images.length : 0

  const addFiles = (list: FileList | null) => {
    if (!list) return
    setError('')
    const next = [...files, ...Array.from(list)].slice(0, CHECK_IMAGES_MAX)
    const bad = next.find((f) => !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
    if (bad) return setError('Yalnızca PNG, JPG veya WEBP görsel ekleyebilirsiniz.')
    if (next.reduce((s, f) => s + f.size, 0) > CHECK_UPLOAD_MAX_BYTES) return setError('Görsellerin toplam boyutu 4 MB\'ı geçmemelidir.')
    setFiles(next)
  }

  const send = async (status: CheckStatus) => {
    if (status === 'issue' && note.trim().length < 5) return setError('Lütfen karşılaştığınız sorunu açıklayınız.')
    setBusy(true)
    setError('')
    const form = new FormData()
    form.set('updateId', updateId)
    form.set('status', status)
    form.set('note', status === 'issue' ? note.trim() : '')
    form.set('keepImages', keepOld ? '1' : '0')
    if (status === 'issue') files.forEach((f) => form.append('images', f))
    try {
      const res = await fetch('/api/panel/update-check', { method: 'POST', body: form })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; images?: number; at?: string }
      if (!res.ok || !data.ok) throw new Error(data.error || 'Kontrol kaydedilemedi.')
      onSaved({
        updateId,
        username: '',
        displayName: '',
        status,
        note: status === 'issue' ? note.trim() : '',
        images: Array.from({ length: data.images ?? 0 }, (_, i) => `yerel-${i}`),
        at: data.at ?? new Date().toISOString(),
      })
      setFiles([])
      setEditing(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kontrol kaydedilemedi.')
    } finally {
      setBusy(false)
    }
  }

  if (mine && !editing) {
    const ok = mine.status === 'ok'
    return (
      <div className={cn('flex flex-col gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between', ok ? 'border-success/40 bg-success/5' : 'border-amber-400/40 bg-amber-400/5')}>
        <p className="flex items-start gap-2 text-sm leading-relaxed text-foreground">
          {ok ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <OctagonAlert className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden="true" />}
          <span>
            {ok ? 'Bu duyuruyu kontrol ettiniz ve sorun olmadığını bildirdiniz.' : 'Bu duyuru için sorun bildirdiniz. Bildiriminiz ana yöneticiye iletildi.'}{' '}
            <span className="text-muted-foreground">({showTime(mine.at)})</span>
          </span>
        </p>
        <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary">
          Bildirimi değiştir
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/50 bg-primary/5 p-3.5">
      <div className="flex flex-col gap-1">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
          Kontrol zorunludur
        </h4>
        <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
          Lütfen bu duyuruda anlatılan değişikliği panelde ve sitede kendiniz kontrol ediniz. Sorun yoksa &quot;Sorun yok&quot;, sorun varsa &quot;Sorun bildir&quot; seçeneğini kullanınız. Bildiriminiz yalnızca ana yönetici tarafından görülür.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={busy}
          onClick={() => send('ok')}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-success px-3 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy && mode !== 'issue' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CircleCheck className="size-4" aria-hidden="true" />}
          Sorun yok
        </button>
        <button
          type="button"
          disabled={busy}
          aria-expanded={mode === 'issue'}
          onClick={() => setMode((m) => (m === 'issue' ? null : 'issue'))}
          className={cn(
            'inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:opacity-60',
            mode === 'issue' ? 'border-amber-400 bg-amber-400/15 text-foreground' : 'border-border text-foreground hover:bg-secondary',
          )}
        >
          <OctagonAlert className="size-4 text-amber-400" aria-hidden="true" />
          Sorun bildir
        </button>
      </div>

      {mode === 'issue' && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-foreground">Karşılaştığınız sorun</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, CHECK_NOTE_MAX))}
              rows={4}
              placeholder="Hangi ekranda, ne yaptığınızda, ne beklediğinizi ve ne olduğunu yazınız."
              className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <span className="self-end text-[11px] tabular-nums text-muted-foreground">
              {note.length} / {CHECK_NOTE_MAX}
            </span>
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-foreground">Ekran görüntüsü (isteğe bağlı, en fazla {CHECK_IMAGES_MAX})</span>
            {oldCount > 0 && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={keepOld} onChange={(e) => setKeepOld(e.target.checked)} className="size-4 accent-[var(--primary)]" />
                Daha önce eklediğim {oldCount} görsel kalsın
              </label>
            )}
            {files.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex max-w-full items-center gap-1.5 rounded-md border border-border bg-background py-1 pl-2 pr-1 text-xs text-foreground">
                    <span className="max-w-48 truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
                      <X className="size-3.5" aria-hidden="true" />
                      <span className="sr-only">{f.name} görselini kaldır</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
            <button
              type="button"
              disabled={files.length >= CHECK_IMAGES_MAX}
              onClick={() => input.current?.click()}
              className="inline-flex min-h-9 w-fit items-center gap-2 rounded-lg border border-dashed border-border px-3 text-sm text-foreground hover:bg-secondary disabled:opacity-50"
            >
              <ImagePlus className="size-4" aria-hidden="true" />
              Görsel ekle
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => send('issue')}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Sorunu ana yöneticiye gönder
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {mine && (
        <button type="button" onClick={() => setEditing(false)} className="w-fit text-xs text-muted-foreground underline-offset-2 hover:underline">
          Vazgeç
        </button>
      )}
    </div>
  )
}

/** Owner side: every staff answer for one announcement. */
export function OwnerReview({ updateId, team }: { updateId: string; team: TeamChecks }) {
  const answers = team.checks.filter((c) => c.updateId === updateId)
  const answered = new Set(answers.map((a) => a.username))
  const waiting = team.staff.filter((s) => !answered.has(s.username))
  const issues = answers.filter((a) => a.status === 'issue')
  const oks = answers.filter((a) => a.status === 'ok')

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-background/40 p-3.5">
      <h4 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
        <UserRoundCheck className="size-4 text-primary" aria-hidden="true" />
        Personel kontrolleri
        <span className="text-xs font-normal text-muted-foreground">
          {oks.length} sorun yok · {issues.length} sorun · {waiting.length} bekliyor (toplam {team.staff.length} personel)
        </span>
      </h4>
      <p className="text-xs text-muted-foreground">Bu bölüm yalnızca ana yönetici hesabında görünür.</p>

      {issues.length > 0 && (
        <ul className="flex flex-col gap-2">
          {issues.map((a) => (
            <li key={a.username} className="flex flex-col gap-2 rounded-lg border border-amber-400/40 bg-amber-400/5 p-3">
              <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-foreground">
                <OctagonAlert className="size-4 text-amber-400" aria-hidden="true" />
                {a.displayName}
                <span className="text-xs font-normal text-muted-foreground">@{a.username} · {showTime(a.at)}</span>
              </p>
              <p className="whitespace-pre-wrap text-pretty text-sm leading-relaxed text-foreground/90">{a.note}</p>
              {a.images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {a.images.map((p, i) => (
                    <a key={p} href={checkImageUrl(p)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border border-border">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private, session-checked image */}
                      <img src={checkImageUrl(p)} alt={`${a.displayName} tarafından eklenen görsel ${i + 1}`} className="h-24 w-auto max-w-40 object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {oks.length > 0 && (
        <p className="text-sm leading-relaxed text-foreground/90">
          <span className="font-semibold text-success">Sorun yok:</span> {oks.map((a) => a.displayName).join(', ')}
        </p>
      )}
      {waiting.length > 0 && (
        <p className="text-sm leading-relaxed text-foreground/90">
          <span className="font-semibold text-muted-foreground">Henüz kontrol etmeyen:</span> {waiting.map((s) => s.displayName).join(', ')}
        </p>
      )}
      {team.staff.length === 0 && <p className="text-sm text-muted-foreground">Aktif personel hesabı bulunmamaktadır.</p>}
    </div>
  )
}
