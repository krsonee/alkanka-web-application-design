'use client'

import { useState, useTransition } from 'react'
import { RotateCcw } from 'lucide-react'
import { BUTTON_TEXT_MAX } from '@/lib/tg-buttons'
import { DEFAULT_MENU, MENU_QUESTION_MAX, inRows, type SupportMenu } from '@/lib/tg-system-buttons-shared'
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
  const topicNames = categories.length ? categories : ['Diğer']
  const siteRows = [
    ...inRows(siteNames.map((text) => ({ text, style: menu.sponsorStyle })), menu.sponsorPerRow),
    [{ text: menu.generalText, style: menu.generalStyle, emoji: menu.generalEmoji }],
  ]
  const topicRows = inRows(topicNames.map((text) => ({ text, style: menu.categoryStyle })), menu.categoryPerRow)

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
