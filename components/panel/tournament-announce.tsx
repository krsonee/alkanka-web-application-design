'use client'

import { useActionState, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, Loader2, Send } from 'lucide-react'
import { announceTournamentAction, tournamentDraftAction } from '@/app/panel/arena-actions'
import { Flash } from '@/components/panel/flash'
import { ANNOUNCE_KINDS, ANNOUNCE_NOTE_MAX, type AnnounceKind } from '@/lib/tournament-telegram-shared'
import type { Tournament } from '@/lib/tournaments-shared'

type State = { ok?: boolean; message?: string }

const PLACES = [
  { name: 'main', label: 'Ana kanal', hint: 'Duyuru kanalı' },
  { name: 'chat', label: 'Sohbet grubu', hint: 'Grup + site sohbeti' },
  { name: 'dm', label: 'Katılanlara DM', hint: 'Telegram hesabı bağlı olanlar' },
  { name: 'dmAll', label: 'Tüm üyelere DM', hint: 'Katılmayan, Telegram hesabı bağlı herkes' },
] as const

/** Sends a tournament announcement to Telegram whenever the team wants: before the start, at the start, or as a last call. */
export function TournamentAnnounce({ t }: { t: Tournament }) {
  const allowed = ANNOUNCE_KINDS.filter((k) => (t.status === 'basladi' ? k.value === 'basladi' : k.value !== 'basladi'))
  const [kind, setKind] = useState<AnnounceKind>(allowed[0]?.value ?? 'acildi')
  const [state, action, pending] = useActionState<State, FormData>(announceTournamentAction, {})
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [drafting, startDraft] = useTransition()
  const [draftError, setDraftError] = useState('')
  if (!allowed.length || (t.status !== 'kayit' && t.status !== 'basladi')) return null
  const hint = ANNOUNCE_KINDS.find((k) => k.value === kind)?.hint

  const openInPostCenter = () => {
    setDraftError('')
    const note = String(new FormData(formRef.current ?? undefined).get('note') ?? '')
    startDraft(async () => {
      const result = await tournamentDraftAction({ id: t.id, kind, note })
      if (result.ok && result.id) router.push(`/panel?b=telegram&s=post-new&taslak=${result.id}`)
      else setDraftError(result.message || 'Taslak hazırlanamadı.')
    })
  }

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-bold text-foreground">{"Telegram'da duyur"}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Mesaj turnuvanın kendi sayfasının linkiyle gider. Butonların yazısını, rengini ve emojisini Telegram → Botlar → Bot butonları ekranından değiştirebilirsin.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-bold text-foreground">Ne duyurulsun?</legend>
        <div className="flex flex-wrap gap-2">
          {allowed.map((k) => (
            <button
              key={k.value}
              type="button"
              onClick={() => setKind(k.value)}
              aria-pressed={kind === k.value}
              className={
                kind === k.value
                  ? 'rounded-lg border border-primary bg-primary/10 px-3 py-2 text-xs font-bold text-foreground'
                  : 'rounded-lg border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-secondary'
              }
            >
              {k.label}
            </button>
          ))}
        </div>
        {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-bold text-foreground">Nereye gitsin?</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PLACES.map((p) => (
            <label key={p.name} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input
                type="checkbox"
                name={p.name}
                defaultChecked={p.name === 'dmAll' ? false : p.name !== 'dm' || t.status === 'basladi'}
                className="size-4 accent-primary"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-xs font-bold text-foreground">{p.label}</span>
                <span className="text-xs text-muted-foreground">{p.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-foreground">Ek not (isteğe bağlı)</span>
        <textarea
          name="note"
          rows={2}
          maxLength={ANNOUNCE_NOTE_MAX}
          placeholder="Örn. İlk 50 kişiye ekstra 500 KC!"
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground"
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        {pending ? 'Gönderiliyor…' : 'Duyuruyu gönder'}
      </button>
      <Flash ok={!!state.ok} text={state.message ?? null} token={state} className="text-xs" />

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {"Görsel, video, ek buton eklemek ya da yazıyı baştan düzenlemek için duyuruyu Post Merkezi'nde aç. Ana kanal ve sohbet grubu seçili gelir; önizlemeye bakıp oradan gönderirsin."}
        </p>
        <button
          type="button"
          disabled={drafting}
          onClick={openInPostCenter}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-bold text-foreground hover:bg-secondary disabled:opacity-60"
        >
          {drafting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
          {drafting ? 'Hazırlanıyor…' : 'Görsel, video, buton ekleyip düzenle'}
        </button>
        {draftError && <p role="alert" className="text-xs text-destructive">{draftError}</p>}
      </div>
    </form>
  )
}
