'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import {
  BUTTON_STYLES,
  BUTTON_TEXT_MAX,
  MAX_PER_ROW,
  MAX_POST_BUTTONS,
  STYLE_LABEL,
  buttonLayout,
  type ButtonStyle,
  type PostButton,
} from '@/lib/tg-buttons'
import { TgButtonPreview } from '@/components/panel/tg-button-preview'
import { EmojiPicker } from '@/components/panel/emoji-picker'

const input =
  'w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none'

export type LinkChoice = { label: string; url: string }

const iconBtn =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent'

/** Buttons placed under a shared post. Posts the rows as JSON in a hidden field. */
export function ButtonRows({
  name = 'buttons',
  initial = [],
  links = [],
  legend = 'Post altı butonları',
  onChange,
}: {
  name?: string
  initial?: PostButton[]
  /** Ready links (short links, sponsor links) offered while typing the address. */
  links?: LinkChoice[]
  legend?: string
  /** For forms that keep their own state instead of reading the hidden field. */
  onChange?: (rows: PostButton[]) => void
}) {
  const [rows, setRows] = useState<PostButton[]>(initial)
  const report = useRef(onChange)
  report.current = onChange
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    report.current?.(rows)
  }, [rows])
  const listId = useId()
  const edit = (index: number, patch: Partial<PostButton>) => setRows((list) => list.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const move = (index: number, by: -1 | 1) =>
    setRows((list) => {
      const to = index + by
      if (to < 0 || to >= list.length) return list
      const next = [...list]
      ;[next[index], next[to]] = [next[to], next[index]]
      return next
    })

  // A button can only sit beside the one before it while that row still has room.
  const layout = buttonLayout(rows)
  const rowOf = (i: number) => {
    let seen = 0
    for (const row of layout) {
      if (i < seen + row.length) return row
      seen += row.length
    }
    return []
  }
  const canBeside = (i: number) => i > 0 && (rows[i].beside || rowOf(i - 1).length < MAX_PER_ROW)

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-medium text-foreground">{legend}</legend>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      {links.length > 0 && (
        <datalist id={listId}>
          {links.map((link) => (
            <option key={link.url} value={link.url}>
              {link.label}
            </option>
          ))}
        </datalist>
      )}

      {rows.map((row, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">{i + 1}. buton</span>
            <div className="flex items-center">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${i + 1}. butonu yukarı taşı`} className={iconBtn}>
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === rows.length - 1}
                aria-label={`${i + 1}. butonu aşağı taşı`}
                className={iconBtn}
              >
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setRows((list) => list.filter((_, at) => at !== i))}
                aria-label={`${i + 1}. butonu kaldır`}
                className={`${iconBtn} hover:bg-destructive/10 hover:text-destructive`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="flex min-w-0 items-center gap-2">
              <input
                aria-label={`${i + 1}. butonun yazısı`}
                value={row.text}
                maxLength={BUTTON_TEXT_MAX}
                placeholder="Örn. Siteye git"
                onChange={(e) => edit(i, { text: e.target.value })}
                className={input}
              />
              <EmojiPicker
                label={`${i + 1}. butona emoji ekle`}
                onPick={(e) => edit(i, { text: `${row.text}${row.text && !row.text.endsWith(' ') ? ' ' : ''}${e}`.slice(0, BUTTON_TEXT_MAX) })}
                onPremium={(id) => edit(i, { emoji: id })}
              />
            </div>
            <input
              aria-label={`${i + 1}. butonun linki`}
              value={row.url}
              type="url"
              inputMode="url"
              list={links.length ? listId : undefined}
              placeholder="https://..."
              onChange={(e) => edit(i, { url: e.target.value })}
              className={input}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <StylePicker label={`${i + 1}. butonun rengi`} value={row.style} onChange={(style) => edit(i, { style })} />
            <input
              aria-label={`${i + 1}. butonun premium emoji kimliği`}
              value={row.emoji ?? ''}
              inputMode="numeric"
              placeholder="Premium emoji kimliği (isteğe bağlı)"
              onChange={(e) => edit(i, { emoji: e.target.value.replace(/\D/g, '') || undefined })}
              className={input}
            />
          </div>
          {i > 0 && (
            <label className={`flex items-center gap-2 text-sm ${canBeside(i) ? 'text-foreground' : 'text-muted-foreground'}`}>
              <input
                type="checkbox"
                checked={Boolean(row.beside)}
                disabled={!canBeside(i)}
                onChange={(e) => edit(i, { beside: e.target.checked || undefined })}
                className="size-4 accent-primary"
              />
              Üstteki butonun yanına koy
              {!canBeside(i) && <span className="text-xs">(satırda en fazla {MAX_PER_ROW} buton)</span>}
            </label>
          )}
        </div>
      ))}

      {rows.length < MAX_POST_BUTTONS && (
        <button
          type="button"
          onClick={() => setRows((list) => [...list, { text: '', url: '' }])}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-dashed border-border px-3 py-2 text-sm font-medium text-foreground hover:border-primary hover:text-primary"
        >
          <Plus className="size-4" aria-hidden />
          Buton ekle
        </button>
      )}

      {rows.some((row) => row.text.trim()) && <TgButtonPreview rows={layout} />}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Renk ve premium emoji Telegram&apos;ın yeni özellikleri. Bot bunları kullanamazsa post aynı butonlarla sade gider, kaybolmaz.
      </p>
    </fieldset>
  )
}

export function StylePicker({ label, value, onChange }: { label: string; value?: ButtonStyle; onChange: (style?: ButtonStyle) => void }) {
  return (
    <select aria-label={label} value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as ButtonStyle | undefined)} className={input}>
      {(['', ...BUTTON_STYLES] as const).map((style) => (
        <option key={style} value={style}>
          Renk: {STYLE_LABEL[style]}
        </option>
      ))}
    </select>
  )
}
