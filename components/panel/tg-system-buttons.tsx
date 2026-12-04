'use client'

import { useState, useTransition } from 'react'
import { RotateCcw } from 'lucide-react'
import { BUTTON_TEXT_MAX } from '@/lib/tg-buttons'
import { SYSTEM_BUTTONS, type SystemButtonKey, type SystemLook, type SystemLooks } from '@/lib/tg-system-buttons-shared'
import { saveSystemButtonsAction } from '@/app/panel/tg-post-actions'
import { StylePicker } from '@/components/panel/tg-button-rows'
import { TgButtonPreview } from '@/components/panel/tg-button-preview'

const input =
  'w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none'

const GROUPS = [...new Set(SYSTEM_BUTTONS.map((b) => b.where))]

/** Labels, colors and icons of the buttons the bots add by themselves. Links and actions stay fixed. */
export function TgSystemButtons({ initial }: { initial: SystemLooks }) {
  const [looks, setLooks] = useState<SystemLooks>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(looks) !== saved

  const edit = (key: SystemButtonKey, patch: Partial<SystemLook>) =>
    setLooks((all) => ({ ...all, [key]: { text: all[key]?.text ?? '', ...all[key], ...patch } }))
  const reset = (key: SystemButtonKey) =>
    setLooks((all) => {
      const next = { ...all }
      delete next[key]
      return next
    })

  const save = () =>
    start(async () => {
      const result = await saveSystemButtonsAction(looks)
      setNote(result)
      if (result.ok) setSaved(JSON.stringify(looks))
    })

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground text-balance">Botların kendi butonları</h2>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Botların mesajlara kendiliğinden eklediği butonların yazısını, rengini ve premium emojisini buradan değiştir. Butonun
          götürdüğü yer ve yaptığı iş değişmez. Boş bırakılan yazı varsayılan haliyle gider.
        </p>
      </header>

      {GROUPS.map((group) => {
        const items = SYSTEM_BUTTONS.filter((b) => b.where === group)
        return (
          <div key={group} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">{group}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">{items[0].note}</p>
            {items.map((b) => {
              const look = looks[b.key]
              return (
                <div key={b.key} className="flex flex-col gap-2 rounded-xl bg-secondary/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Varsayılan: {b.text}</span>
                    {look && (
                      <button
                        type="button"
                        onClick={() => reset(b.key)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                        Varsayılana dön
                      </button>
                    )}
                  </div>
                  <input
                    aria-label={`${b.text} butonunun yazısı`}
                    value={look?.text ?? ''}
                    maxLength={BUTTON_TEXT_MAX}
                    placeholder={b.text}
                    onChange={(e) => edit(b.key, { text: e.target.value })}
                    className={input}
                  />
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <StylePicker label={`${b.text} butonunun rengi`} value={look?.style} onChange={(style) => edit(b.key, { style })} />
                    <input
                      aria-label={`${b.text} butonunun premium emoji kimliği`}
                      value={look?.emoji ?? ''}
                      inputMode="numeric"
                      placeholder="Premium emoji kimliği"
                      onChange={(e) => edit(b.key, { emoji: e.target.value.replace(/\D/g, '') || undefined })}
                      className={input}
                    />
                  </div>
                </div>
              )
            })}
            <TgButtonPreview rows={[items.map((b) => ({ text: looks[b.key]?.text || b.text, style: looks[b.key]?.style, emoji: looks[b.key]?.emoji }))]} />
          </div>
        )
      })}

      <p className="text-xs leading-relaxed text-muted-foreground">
        Premium emoji kimliğini Post Merkezi&apos;ndeki emoji paketlerinden kopyalayabilirsin. Telegram rengi ya da emojiyi kabul etmezse
        buton sade haliyle gider.
      </p>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background py-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || pending}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {pending ? 'Kaydediliyor...' : 'Kaydet'}
        </button>
        {note && (
          <p role="status" className={`text-sm ${note.ok ? 'text-success' : 'text-destructive'}`}>
            {note.message}
          </p>
        )}
      </div>
    </section>
  )
}
