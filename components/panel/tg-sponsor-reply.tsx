'use client'

import { ArrowDown, ArrowUp } from 'lucide-react'
import { BUTTON_STYLES, STYLE_LABEL, type ButtonStyle } from '@/lib/tg-buttons'
import { SPONSOR_CAPTION_MAX, type SponsorReplyItem, type SponsorReplyMode } from '@/lib/tg-hub-shared'
import { input } from '@/components/panel/tg-hub-ui'
import { EmojiPicker } from '@/components/panel/emoji-picker'

type Sponsor = { id: string; name: string; logo: string }

const blank = (id: string): SponsorReplyItem => ({ id, enabled: true, label: '', url: '', photo: '', caption: '' })

/**
 * Every active sponsor in the saved order; one added to the site later is appended switched on,
 * the same way the bot treats it.
 */
export function mergedItems(items: SponsorReplyItem[], sponsors: Sponsor[]): SponsorReplyItem[] {
  const known = new Set(sponsors.map((s) => s.id))
  const kept = items.filter((i) => known.has(i.id))
  const have = new Set(kept.map((i) => i.id))
  return [...kept, ...sponsors.filter((s) => !have.has(s.id)).map((s) => blank(s.id))]
}

export function SponsorReplyList({
  items,
  sponsors,
  mode,
  limit,
  onChange,
}: {
  items: SponsorReplyItem[]
  sponsors: Sponsor[]
  mode: SponsorReplyMode
  limit: number
  onChange: (items: SponsorReplyItem[]) => void
}) {
  const list = mergedItems(items, sponsors)
  const byId = new Map(sponsors.map((s) => [s.id, s]))
  const set = (id: string, patch: Partial<SponsorReplyItem>) => onChange(list.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  const move = (index: number, by: number) => {
    const next = [...list]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item)
    onChange(next)
  }
  if (!list.length) return <p className="text-xs text-muted-foreground">Sponsorlar bölümünde aktif sponsor yok.</p>
  let shown = 0
  return (
    <ul className="flex flex-col gap-2">
      {list.map((item, i) => {
        const s = byId.get(item.id)!
        const inReply = item.enabled && shown < limit
        if (item.enabled) shown++
        const photo = item.photo || s.logo
        return (
          <li key={item.id} className="flex flex-col gap-2 rounded-lg border border-border bg-background/40 p-3">
            <div className="flex items-center gap-2">
              <div className="flex flex-col">
                <button type="button" className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`${s.name} yukarı`}>
                  <ArrowUp className="size-3.5" />
                </button>
                <button type="button" className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`${s.name} aşağı`}>
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
              {photo ? <img src={photo} alt="" className="size-9 rounded bg-secondary object-contain" /> : <span className="size-9 rounded bg-secondary" aria-hidden />}
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
              {item.enabled && !inReply && <span className="text-[11px] text-muted-foreground">sınır dışında</span>}
              <label className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={item.enabled} onChange={(e) => set(item.id, { enabled: e.target.checked })} />
                Göster
              </label>
            </div>
            {item.enabled && (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  Buton yazısı
                  <input className={input} placeholder={s.name} maxLength={40} value={item.label} onChange={(e) => set(item.id, { label: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  Buton linki
                  <input className={input} placeholder="Boşsa sitedeki takipli link" value={item.url} onChange={(e) => set(item.id, { url: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  Buton rengi
                  <select className={input} value={item.style ?? ''} onChange={(e) => set(item.id, { style: (e.target.value || undefined) as ButtonStyle | undefined })}>
                    <option value="">{STYLE_LABEL['']}</option>
                    {BUTTON_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {STYLE_LABEL[st]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  Buton emojisi (normal ya da premium)
                  <span className="flex items-center gap-2">
                    <input className={input} placeholder="Premium emoji ID, isteğe bağlı" value={item.emoji ?? ''} onChange={(e) => set(item.id, { emoji: e.target.value.replace(/\D/g, '') || undefined })} />
                    <EmojiPicker
                      label={`${s.name} butonuna emoji ekle`}
                      onPick={(emoji) => set(item.id, { label: `${emoji} ${(item.label || s.name).replace(/^\S+\s/, (w) => (/\p{Extended_Pictographic}/u.test(w) ? '' : w))}`.slice(0, 40) })}
                      onPremium={(id) => set(item.id, { emoji: id })}
                    />
                  </span>
                </label>
                {mode === 'cards' && (
                  <>
                    <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-2">
                      Görsel adresi
                      <input className={input} placeholder="Boşsa sponsor logosu" value={item.photo} onChange={(e) => set(item.id, { photo: e.target.value })} />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-muted-foreground sm:col-span-2">
                      Görselin altındaki yazı
                      <textarea className={`${input} min-h-16`} placeholder={s.name} maxLength={SPONSOR_CAPTION_MAX} value={item.caption} onChange={(e) => set(item.id, { caption: e.target.value })} />
                    </label>
                  </>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
