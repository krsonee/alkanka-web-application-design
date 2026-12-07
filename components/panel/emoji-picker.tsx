'use client'

import { useEffect, useRef, useState } from 'react'
import useSWR from 'swr'
import { Search, Smile } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EMOJI_SETS, premiumMatches, searchEmoji } from '@/lib/emoji-data'
import { emojiPacksAction } from '@/app/panel/tg-post-actions'
import { EMOJI_IMAGE_PATH } from '@/lib/tg-posts-shared'

export const EMOJI_GROUPS: { label: string; emojis: string[] }[] = EMOJI_SETS.map((s) => ({ label: s.label, emojis: s.items.map((i) => i.emoji) }))

const cell = 'flex size-9 items-center justify-center rounded-md text-lg hover:bg-secondary focus-visible:bg-secondary'

function PremiumImage({ id, emoji }: { id: string; emoji: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span aria-hidden="true">{emoji}</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${EMOJI_IMAGE_PATH}${id}`} alt="" loading="lazy" draggable={false} className="size-7 object-contain" onError={() => setFailed(true)} />
}

/**
 * Search box over every ordinary emoji and, when `onPremium` is given, every premium emoji the team added.
 * "çiçek" finds all flowers, plain and premium. With `browse` the full list shows while nothing is typed.
 */
export function EmojiSearch({
  onPick,
  onPremium,
  browse = true,
  autoFocus,
}: {
  onPick: (emoji: string) => void
  onPremium?: (id: string, emoji: string) => void
  browse?: boolean
  autoFocus?: boolean
}) {
  const [query, setQuery] = useState('')
  const { data: packs = [] } = useSWR(onPremium ? 'tg-emoji-packs' : null, emojiPacksAction, { revalidateOnFocus: false, shouldRetryOnError: false })
  const premium = packs.flatMap((p) => p.emojis.map((e) => ({ ...e, pack: p.title })))
  const plain = searchEmoji(query)
  const special = onPremium ? premiumMatches(premium, query).slice(0, 120) : []
  const typed = query.trim().length > 0

  return (
    <div className="flex flex-col gap-2">
      <label className="relative flex items-center">
        <span className="sr-only">Emoji ara</span>
        <Search className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Emoji ara: çiçek, kalp, ateş, para, futbol..."
          className="h-10 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-sm text-foreground focus:border-primary focus:outline-none"
        />
      </label>

      {typed && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">{`Normal emoji (${plain.length})`}</span>
            {plain.length ? (
              <div className="flex flex-wrap gap-0.5">
                {plain.map((e) => (
                  <button key={e} type="button" aria-label={e} className={cell} onClick={() => onPick(e)}>
                    {e}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Bu kelimeyle normal emoji bulunamadı.</p>
            )}
          </div>
          {onPremium && (
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-muted-foreground">{`Premium emoji (${special.length})`}</span>
              {special.length ? (
                <div className="flex flex-wrap gap-0.5">
                  {special.map((e) => (
                    <button key={e.id} type="button" aria-label={`${e.emoji} premium (${e.pack})`} title={e.pack} className={cell} onClick={() => onPremium(e.id, e.emoji)}>
                      <PremiumImage id={e.id} emoji={e.emoji} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {premium.length ? 'Bu kelimeyle premium emoji bulunamadı.' : 'Henüz premium emoji paketi eklenmemiş (Post Merkezi → Emoji → Premium paket ekle).'}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {!typed && browse && (
        <div className="flex flex-col gap-2">
          {EMOJI_GROUPS.map((g) => (
            <div key={g.label} className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-muted-foreground">{g.label}</span>
              <div className="flex flex-wrap gap-0.5">
                {g.emojis.map((e, i) => (
                  <button key={`${e}-${i}`} type="button" aria-label={e} className={cell} onClick={() => onPick(e)}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {onPremium &&
            packs.map((p) => (
              <div key={p.name} className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-muted-foreground">{`${p.title} (premium)`}</span>
                <div className="flex flex-wrap gap-0.5">
                  {p.emojis.map((e) => (
                    <button key={e.id} type="button" aria-label={`${e.emoji} premium`} className={cell} onClick={() => onPremium(e.id, e.emoji)}>
                      <PremiumImage id={e.id} emoji={e.emoji} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}

/** Small "Emoji" button that opens the search picker. Premium emoji appear when `onPremium` is given. */
export function EmojiPicker({
  onPick,
  onPremium,
  label = 'Emoji ekle',
  text = 'Emoji',
}: {
  onPick: (emoji: string) => void
  onPremium?: (id: string, emoji: string) => void
  label?: string
  text?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold',
          open ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:bg-secondary hover:text-foreground',
        )}
      >
        <Smile className="size-4" aria-hidden />
        {text}
      </button>
      {open && (
        <div role="dialog" aria-label="Emoji seç" className="absolute right-0 z-30 mt-2 flex max-h-96 w-80 max-w-[calc(100vw-2rem)] flex-col overflow-y-auto rounded-xl border border-border bg-card p-3 shadow-xl">
          <EmojiSearch
            autoFocus
            onPick={(e) => onPick(e)}
            onPremium={
              onPremium
                ? (id, e) => {
                    onPremium(id, e)
                    setOpen(false)
                  }
                : undefined
            }
          />
        </div>
      )}
    </div>
  )
}
