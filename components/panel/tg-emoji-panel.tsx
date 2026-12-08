'use client'

import { useRef, useState, useTransition, type FormEvent } from 'react'
import useSWR from 'swr'
import { Plus, Smile, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { addEmojiPackAction, emojiPacksAction, removeEmojiPackAction } from '@/app/panel/tg-post-actions'
import { EMOJI_GROUPS, EmojiSearch } from '@/components/panel/emoji-picker'
import { btn, btnGhost, input } from '@/components/panel/tg-hub-ui'
import { retryEmojiImages } from '@/components/panel/tg-post-preview'
import { EMOJI_IMAGE_PATH, type EmojiPack } from '@/lib/tg-posts-shared'

type Bot = { id: number; name: string; username: string }
type Result = { ok: boolean; message: string }

const NORMAL = 'normal'
const cell = 'flex size-9 items-center justify-center rounded-md text-lg hover:bg-secondary focus-visible:bg-secondary'
const sectionId = (name: string) => `emoji-sec-${name}`

/** The still picture of a premium emoji; the plain emoji stands in when the picture cannot be loaded. */
function EmojiImage({ id, emoji, className = 'size-7' }: { id: string; emoji: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span aria-hidden="true">{emoji}</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${EMOJI_IMAGE_PATH}${id}`} alt="" loading="lazy" draggable={false} className={cn('object-contain', className)} onError={() => setFailed(true)} />
}

function SectionHead({ title, count, onRemoved, pack }: { title: string; count: number; pack?: EmojiPack; onRemoved?: (r: Result) => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, start] = useTransition()
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 bg-card/95 px-1 py-1.5 backdrop-blur">
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-muted-foreground">
        {title} <span className="font-normal">· {count}</span>
      </span>
      {pack && onRemoved &&
        (confirming ? (
          <span className="flex items-center gap-1">
            <button
              type="button"
              className="rounded px-2 py-0.5 text-xs font-medium text-destructive hover:bg-destructive/10"
              disabled={busy}
              onClick={() => start(async () => onRemoved(await removeEmojiPackAction(pack.name)))}
            >
              {busy ? 'Kaldırılıyor…' : 'Kaldır'}
            </button>
            <button type="button" className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Vazgeç
            </button>
          </span>
        ) : (
          <button
            type="button"
            aria-label={`${title} paketini kaldır`}
            className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        ))}
    </div>
  )
}

function AddPack({ bots, onAdded, onCancel }: { bots: Bot[]; onAdded: (name: string | null, result: Result) => void; onCancel: () => void }) {
  const [botId, setBotId] = useState(bots[0]?.id ?? 0)
  const [link, setLink] = useState('')
  const [busy, start] = useTransition()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // The post form around the writing area must not be submitted by this one.
    e.stopPropagation()
    start(async () => {
      const result = await addEmojiPackAction(botId, link)
      if (result.ok) setLink('')
      onAdded('name' in result && typeof result.name === 'string' ? result.name : null, result)
    })
  }

  if (!bots.length) return <p className="text-xs text-muted-foreground">Paket eklemek için önce bir bot bağla.</p>
  return (
    <form className="flex flex-col gap-2 rounded-md border border-border bg-background/40 p-3" onSubmit={submit}>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Telegram’da emoji paketini aç, linkini kopyala ve buraya yapıştır (<span className="font-mono">t.me/addemoji/…</span>). İstediğin kadar paket ekleyebilirsin.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {bots.length > 1 && (
          <select aria-label="Paketi okuyacak bot" className={cn(input, 'sm:w-44')} value={botId} onChange={(e) => setBotId(Number(e.target.value))}>
            {bots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <input aria-label="Paket linki" className={cn(input, 'flex-1')} value={link} placeholder="https://t.me/addemoji/PaketAdi" onChange={(e) => setLink(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className={btn} disabled={busy || !link.trim()}>
          {busy ? 'Paket okunuyor…' : 'Paketi ekle'}
        </button>
        <button type="button" className={btnGhost} onClick={onCancel}>
          Vazgeç
        </button>
      </div>
    </form>
  )
}

/**
 * Emoji picker of the post writing area, laid out like Telegram's: one scrolling list with a sticky title per
 * pack, and a strip of pack icons below that jumps to a pack. Any number of packs fits without stretching the panel.
 */
export function EmojiPanel({
  bots,
  onEmoji,
  onPremium,
  onClose,
}: {
  bots: Bot[]
  onEmoji: (emoji: string) => void
  onPremium: (id: string, emoji: string) => void
  onClose: () => void
}) {
  const { data: packs = [], isLoading, mutate } = useSWR('tg-emoji-packs', emojiPacksAction, { revalidateOnFocus: false })
  const [active, setActive] = useState(NORMAL)
  const [adding, setAdding] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  const jump = (name: string) => {
    setActive(name)
    const box = scroller.current
    const target = box?.querySelector<HTMLElement>(`#${CSS.escape(sectionId(name))}`)
    if (box && target) box.scrollTo({ top: target.offsetTop - box.offsetTop, behavior: 'smooth' })
  }

  const onScroll = () => {
    const box = scroller.current
    if (!box) return
    const top = box.scrollTop + 8
    let current = NORMAL
    for (const el of box.querySelectorAll<HTMLElement>('[data-emoji-section]')) {
      if (el.offsetTop - box.offsetTop <= top) current = el.dataset.emojiSection ?? NORMAL
    }
    if (current !== active) setActive(current)
  }

  const removed = (r: Result) => {
    setResult(r)
    void mutate()
  }

  const tabClass = (on: boolean) =>
    cn('flex size-9 shrink-0 items-center justify-center rounded-md transition-colors', on ? 'bg-primary/15 ring-1 ring-primary/50' : 'hover:bg-secondary')

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <EmojiSearch browse={false} onPick={onEmoji} onPremium={onPremium} />
        </div>
        <button type="button" aria-label="Emoji panelini kapat" className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {adding ? (
        <AddPack
          bots={bots}
          onCancel={() => setAdding(false)}
          onAdded={(name, r) => {
            setResult(r)
            if (!r.ok) return
            setAdding(false)
            retryEmojiImages()
            void mutate().then(() => name && requestAnimationFrame(() => jump(name)))
          }}
        />
      ) : (
        <div ref={scroller} onScroll={onScroll} className="relative h-72 overflow-y-auto overscroll-contain pr-1">
          <div id={sectionId(NORMAL)} data-emoji-section={NORMAL} className="flex flex-col">
            {EMOJI_GROUPS.map((g) => (
              <div key={g.label} className="flex flex-col">
                <SectionHead title={g.label} count={g.emojis.length} />
                <div className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-0.5">
                  {g.emojis.map((e) => (
                    <button key={e} type="button" aria-label={e} className={cell} onMouseDown={(event) => event.preventDefault()} onClick={() => onEmoji(e)}>
                      {e}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {packs.map((p) => (
            <div key={p.name} id={sectionId(p.name)} data-emoji-section={p.name} className="flex flex-col">
              <SectionHead title={p.title} count={p.emojis.length} pack={p} onRemoved={removed} />
              <div className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-0.5">
                {p.emojis.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-label={`${e.emoji} premium emoji`}
                    className={cell}
                    // Keeps the caret in the writing area while an emoji is picked.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onPremium(e.id, e.emoji)}
                  >
                    <EmojiImage id={e.id} emoji={e.emoji} />
                  </button>
                ))}
              </div>
            </div>
          ))}
          {isLoading && <p className="px-1 py-2 text-xs text-muted-foreground">Premium paketler yükleniyor…</p>}
        </div>
      )}

      <div role="tablist" aria-label="Emoji paketleri" className="flex items-center gap-1 overflow-x-auto border-t border-border pt-2 [scrollbar-width:thin]">
        <button type="button" role="tab" aria-selected={!adding && active === NORMAL} aria-label="Normal emoji" title="Normal emoji" className={tabClass(!adding && active === NORMAL)} onClick={() => { setAdding(false); requestAnimationFrame(() => jump(NORMAL)) }}>
          <Smile className="size-5 text-muted-foreground" aria-hidden="true" />
        </button>
        {packs.map((p) => {
          const first = p.emojis[0]
          return (
            <button
              key={p.name}
              type="button"
              role="tab"
              aria-selected={!adding && active === p.name}
              aria-label={p.title}
              title={p.title}
              className={tabClass(!adding && active === p.name)}
              onClick={() => {
                setAdding(false)
                requestAnimationFrame(() => jump(p.name))
              }}
            >
              {first ? <EmojiImage id={first.id} emoji={first.emoji} className="size-6" /> : <span className="text-xs">{p.title.slice(0, 2)}</span>}
            </button>
          )
        })}
        <button type="button" aria-label="Premium paket ekle" title="Premium paket ekle" className={cn(tabClass(adding), 'text-muted-foreground')} onClick={() => setAdding((v) => !v)}>
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>

      {result && (
        <p role={result.ok ? 'status' : 'alert'} className={cn('px-1 text-xs', result.ok ? 'text-muted-foreground' : 'text-destructive')}>
          {result.message}
        </p>
      )}

      {packs.length > 0 && (
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Hareketli emojiler burada durağan görünür, Telegram’da hareket eder. Premium emoji ancak botun Fragment kullanıcı adı varsa her yerde çıkar; hak yoksa emojinin normal hali gider. Önce “Deneme gönder” ile bak.
        </p>
      )}
    </div>
  )
}
