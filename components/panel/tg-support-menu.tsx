'use client'

import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { BUTTON_TEXT_MAX } from '@/lib/tg-buttons'
import {
  DEFAULT_MENU,
  MENU_QUESTION_MAX,
  MENU_TOPICS_MAX,
  inRows,
  menuSponsors,
  menuTopics,
  type SponsorButton,
  type SupportMenu,
} from '@/lib/tg-system-buttons-shared'
import { saveSupportMenuAction } from '@/app/panel/tg-post-actions'
import { StylePicker } from '@/components/panel/tg-button-rows'
import { TgButtonPreview } from '@/components/panel/tg-button-preview'

const input =
  'w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none'

function PerRow({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-xs text-muted-foreground">{label}</legend>
      <div className="flex gap-2">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={`h-11 flex-1 rounded-xl border text-sm font-medium ${
              value === n ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** The support bot's menu after /start: its two questions and how the site and topic buttons look. */
export function TgSupportMenu({ initial, sponsors, categories }: { initial: SupportMenu; sponsors: string[]; categories: string[] }) {
  const [menu, setMenu] = useState<SupportMenu>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(menu) !== saved
  const set = (patch: Partial<SupportMenu>) => setMenu((m) => ({ ...m, ...patch }))

  const save = () =>
    start(async () => {
      const result = await saveSupportMenuAction(menu)
      setNote(result)
      if (result.ok) setSaved(JSON.stringify(menu))
    })

  const siteNames = sponsors.length ? sponsors : ['Sponsor A', 'Sponsor B']
  const topicNames = menuTopics(menu, categories)
  const shownSponsors = menuSponsors(menu, siteNames)
  const siteRows = [
    ...inRows(shownSponsors.map((s) => ({ text: s.text, style: s.style, emoji: s.emoji })), menu.sponsorPerRow),
    [{ text: menu.generalText, style: menu.generalStyle, emoji: menu.generalEmoji }],
  ]
  const topicRows = inRows(topicNames.map((text) => ({ text, style: menu.categoryStyle })), menu.categoryPerRow)

  const ordered = [...sponsors].sort((a, b) => {
    const order = menu.sponsorOrder ?? []
    const rank = (n: string) => (order.includes(n) ? order.indexOf(n) : order.length + sponsors.indexOf(n))
    return rank(a) - rank(b)
  })
  const editSponsor = (name: string, patch: Partial<SponsorButton>) =>
    setMenu((m) => {
      const next = { ...(m.sponsorButtons?.[name] ?? {}), ...patch }
      for (const k of Object.keys(next) as (keyof SponsorButton)[]) if (next[k] === undefined || next[k] === '' || next[k] === false) delete next[k]
      const all = { ...(m.sponsorButtons ?? {}) }
      if (Object.keys(next).length) all[name] = next
      else delete all[name]
      return { ...m, sponsorButtons: Object.keys(all).length ? all : undefined }
    })
  const moveSponsor = (name: string, step: -1 | 1) => {
    const list = [...ordered]
    const at = list.indexOf(name)
    const to = at + step
    if (to < 0 || to >= list.length) return
    ;[list[at], list[to]] = [list[to], list[at]]
    set({ sponsorOrder: list })
  }
  const topicDraft = menu.topics ?? (categories.length ? categories : [])
  const setTopics = (topics: string[]) => set({ topics: topics.length ? topics : undefined })
  const moveTopic = (at: number, step: -1 | 1) => {
    const list = [...topicDraft]
    const to = at + step
    if (to < 0 || to >= list.length) return
    ;[list[at], list[to]] = [list[to], list[at]]
    setTopics(list)
  }

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground text-balance">Destek botunun /start menüsü</h2>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Üye destek botuna /start yazınca karşılama mesajından sonra gelen menü. Soruları, &quot;genel&quot; butonunu ve site/konu
          butonlarının rengini ve dizilişini buradan ayarla. Sponsorların adı Sponsorlar listesinden, konular Destek ayarlarından gelir.
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">1. adım: site seçimi</h3>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Soru
          <textarea
            value={menu.siteQuestion}
            maxLength={MENU_QUESTION_MAX}
            onChange={(e) => set({ siteQuestion: e.target.value })}
            className={`${input} min-h-16 leading-relaxed`}
          />
        </label>
        <StylePicker label="Sponsor butonlarının rengi" value={menu.sponsorStyle} onChange={(sponsorStyle) => set({ sponsorStyle })} />
        <PerRow label="Bir satırda kaç sponsor butonu" value={menu.sponsorPerRow} onChange={(sponsorPerRow) => set({ sponsorPerRow })} />
        {sponsors.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">Sponsor butonları (sıra, yazı, renk, emoji, gizle)</span>
            <ul className="flex flex-col gap-2">
              {ordered.map((name, i) => {
                const own = menu.sponsorButtons?.[name] ?? {}
                return (
                  <li key={name} className={`flex flex-col gap-2 rounded-xl border border-border bg-background p-3 ${own.hidden ? 'opacity-60' : ''}`}>
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{name}</span>
                      <button type="button" aria-label={`${name} yukarı`} disabled={i === 0} onClick={() => moveSponsor(name, -1)} className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground disabled:opacity-40">
                        <ArrowUp className="size-4" aria-hidden />
                      </button>
                      <button type="button" aria-label={`${name} aşağı`} disabled={i === ordered.length - 1} onClick={() => moveSponsor(name, 1)} className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground disabled:opacity-40">
                        <ArrowDown className="size-4" aria-hidden />
                      </button>
                      <button type="button" aria-pressed={!!own.hidden} onClick={() => editSponsor(name, { hidden: !own.hidden })} className="flex h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs text-muted-foreground hover:text-foreground">
                        {own.hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                        {own.hidden ? 'Gizli' : 'Görünür'}
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <input aria-label={`${name} butonunun yazısı`} value={own.text ?? ''} placeholder={`Yazı (boşsa: ${name})`} maxLength={BUTTON_TEXT_MAX} onChange={(e) => editSponsor(name, { text: e.target.value })} className={input} />
                      <input aria-label={`${name} premium emoji kimliği`} value={own.emoji ?? ''} inputMode="numeric" placeholder="Premium emoji kimliği" onChange={(e) => editSponsor(name, { emoji: e.target.value.replace(/\D/g, '') || undefined })} className={input} />
                    </div>
                    <StylePicker label="Bu butonun rengi (boşsa genel sponsor rengi)" value={own.style} onChange={(style) => editSponsor(name, { style })} />
                  </li>
                )
              })}
            </ul>
            <p className="text-xs leading-relaxed text-muted-foreground">Yeni sponsor eklemek ya da silmek için Telegram Merkezi &rarr; Destek &rarr; Sponsorlar listesini kullan; burada butonun görünüşü ve sırası ayarlanır.</p>
          </div>
        )}
        <div className="flex flex-col gap-2 rounded-xl bg-secondary/40 p-3">
          <span className="text-xs font-medium text-muted-foreground">Genel butonu (sponsorla ilgili olmayan sorular)</span>
          <input
            aria-label="Genel butonunun yazısı"
            value={menu.generalText}
            maxLength={BUTTON_TEXT_MAX}
            onChange={(e) => set({ generalText: e.target.value })}
            className={input}
          />
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <StylePicker label="Genel butonunun rengi" value={menu.generalStyle} onChange={(generalStyle) => set({ generalStyle })} />
            <input
              aria-label="Genel butonunun premium emoji kimliği"
              value={menu.generalEmoji ?? ''}
              inputMode="numeric"
              placeholder="Premium emoji kimliği"
              onChange={(e) => set({ generalEmoji: e.target.value.replace(/\D/g, '') || undefined })}
              className={input}
            />
          </div>
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{menu.siteQuestion}</p>
        <TgButtonPreview rows={siteRows} />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">2. adım: konu seçimi</h3>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Soru
          <textarea
            value={menu.topicQuestion}
            maxLength={MENU_QUESTION_MAX}
            onChange={(e) => set({ topicQuestion: e.target.value })}
            className={`${input} min-h-16 leading-relaxed`}
          />
        </label>
        <StylePicker label="Konu butonlarının rengi" value={menu.categoryStyle} onChange={(categoryStyle) => set({ categoryStyle })} />
        <PerRow label="Bir satırda kaç konu butonu" value={menu.categoryPerRow} onChange={(categoryPerRow) => set({ categoryPerRow })} />
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">{`Konu butonları (en fazla ${MENU_TOPICS_MAX})`}</span>
          <ul className="flex flex-col gap-2">
            {topicDraft.map((topic, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  aria-label={`${i + 1}. konu`}
                  value={topic}
                  maxLength={BUTTON_TEXT_MAX}
                  onChange={(e) => setTopics(topicDraft.map((t, j) => (j === i ? e.target.value : t)))}
                  className={input}
                />
                <button type="button" aria-label="Yukarı" disabled={i === 0} onClick={() => moveTopic(i, -1)} className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground disabled:opacity-40">
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label="Aşağı" disabled={i === topicDraft.length - 1} onClick={() => moveTopic(i, 1)} className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground disabled:opacity-40">
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label={`${topic || 'Konuyu'} sil`} onClick={() => setTopics(topicDraft.filter((_, j) => j !== i))} className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-destructive">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={topicDraft.length >= MENU_TOPICS_MAX}
            onClick={() => setTopics([...topicDraft, 'Yeni konu'])}
            className="inline-flex h-10 items-center justify-center gap-1 self-start rounded-xl border border-dashed border-border px-4 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden />
            Konu ekle
          </button>
          <p className="text-xs leading-relaxed text-muted-foreground">Liste boşsa Destek ayarlarındaki konular kullanılır.</p>
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{`Site: ${siteNames[0]}\n${menu.topicQuestion}`}</p>
        <TgButtonPreview rows={topicRows} />
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background py-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || pending}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:flex-none"
          >
            {pending ? 'Kaydediliyor...' : 'Menüyü kaydet'}
          </button>
          <button
            type="button"
            onClick={() => setMenu(DEFAULT_MENU)}
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border px-4 text-sm text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-4" aria-hidden />
            Varsayılan
          </button>
        </div>
        {note && (
          <p role="status" className={`text-sm ${note.ok ? 'text-success' : 'text-destructive'}`}>
            {note.message}
          </p>
        )}
      </div>
    </section>
  )
}
