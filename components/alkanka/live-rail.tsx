'use client'

import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type KeyboardEvent } from 'react'
import {
  ChevronDown,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Lock,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Percent,
  Pin,
  RefreshCw,
  Send,
  Ticket,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { moderateChat, sendChannelCommentAction, sendChatMessage, startTelegramLink } from '@/app/actions/chat'
import { CHAT_MUTE_OPTIONS, type ChatModAction } from '@/lib/chat-mod-shared'
import type { ChatMessage } from '@/lib/telegram-chat'
import { ChatButtons, ChatText } from '@/components/alkanka/chat-rich-text'
import {
  BROADCAST_CHANNELS,
  type BroadcastSlug,
  type ChannelComment,
  type ChannelFeed,
  type ChannelPost,
  type ChatTab,
  type TelegramAccess,
} from '@/lib/telegram-channels-shared'
import { useTelegramUrl } from './telegram-address'
import { CHAT_FEED_KEY, channelFeedKey, useAccessRecheck, useChannelFeed, useChatFeed, type ChatResponse } from './use-chat-feed'
import { MemberBadge, MemberName, MemberRank } from './kp/member-rank'
import { MemberAvatar } from './member-avatar'

export const OPEN_CHAT_EVENT = 'alkanka:open-chat'

const timeFormat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
const dateTimeFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

const TABS: { id: ChatTab; label: string; icon: typeof Send }[] = [
  { id: 'sohbet', label: 'Sohbet', icon: MessagesSquare },
  { id: 'duyuru', label: BROADCAST_CHANNELS[0].label, icon: Megaphone },
  { id: 'ozel-oran', label: BROADCAST_CHANNELS[1].label, icon: Percent },
  { id: 'promo', label: BROADCAST_CHANNELS[2].label, icon: Ticket },
]

const primaryCta =
  'flex h-10 items-center justify-center gap-2 rounded-lg bg-accent text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60'

const isSubmitKey = (e: KeyboardEvent<HTMLTextAreaElement>) =>
  e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229

export function LinkTelegramButton() {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null)
            const res = await startTelegramLink()
            if (res.ok && res.url) window.open(res.url, '_blank', 'noopener,noreferrer')
            else setError(res.message ?? 'Bağlantı başlatılamadı.')
          })
        }
        className={primaryCta}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Link2 className="size-4" aria-hidden="true" />}
        {"Telegram'ı bağla"}
      </button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </>
  )
}

/** Steps a visitor through login → Telegram link → joining, before any content is shown. */
function JoinGate({
  me,
  inviteUrl,
  place,
  onRecheck,
}: {
  me: TelegramAccess
  inviteUrl: string
  place: Place
  onRecheck: () => Promise<TelegramAccess>
}) {
  const step = !me.loggedIn ? 1 : !me.link ? 2 : 3
  const steps = ['Giriş yap', "Telegram'ı bağla", place.join]
  const [note, setNote] = useState<string | null>(null)
  const [checking, startCheck] = useTransition()

  function check() {
    startCheck(async () => {
      setNote(null)
      const now = await onRecheck().catch(() => null)
      // Once the person is in, the gate is replaced by the content and there is nothing left to say.
      if (now?.joined) return
      setNote(now ? missingStep(now, place) : 'Şu an kontrol edemedik. Birkaç saniye sonra yeniden dene.')
    })
  }

  return (
    <li className="flex flex-1 flex-col items-center justify-center gap-4 px-2 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
        <Lock className="size-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-foreground text-balance">{place.name} üyelere özel</p>
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
          {`Mesajları görmek ve yorum yapmak için Telegram'da ${place.into} katılmış olman gerekiyor.`}
        </p>
      </div>

      <ol className="flex w-full flex-col gap-1.5 text-left" aria-label="Katılım adımları">
        {steps.map((label, i) => {
          const n = i + 1
          const done = n < step
          const current = n === step
          return (
            <li
              key={label}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-semibold',
                current ? 'border-accent/40 bg-accent/10 text-foreground' : 'border-border text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums',
                  done ? 'bg-live text-background' : current ? 'bg-accent text-accent-foreground' : 'bg-secondary',
                )}
              >
                {done ? '✓' : n}
              </span>
              <span className={cn(done && 'line-through')}>{label}</span>
            </li>
          )
        })}
      </ol>

      <div className="flex w-full flex-col gap-2">
        {step === 1 && (
          <a href="#giris" className="flex h-10 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">
            Giriş yap
          </a>
        )}
        {step === 2 && (
          <>
            <LinkTelegramButton />
            <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
              {"Açılan Telegram sohbetinde Başlat'a bas, hesabın bağlanır."}
            </p>
          </>
        )}
        {step === 3 && (
          <>
            <a href={inviteUrl} target="_blank" rel="noopener noreferrer" className={primaryCta}>
              <UserPlus className="size-4" aria-hidden="true" />
              {place.join}
            </a>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{me.link?.tgName}</span> olarak bağlısın
            </p>
          </>
        )}
        {step >= 2 && (
          <button
            type="button"
            onClick={check}
            disabled={checking}
            className="flex min-h-9 items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:no-underline disabled:opacity-70"
          >
            <RefreshCw className={cn('size-3', checking && 'animate-spin')} aria-hidden="true" />
            {checking ? 'Kontrol ediliyor…' : step === 2 ? 'Bağladım, kontrol et' : 'Katıldım, kontrol et'}
          </button>
        )}
        <p role="status" className={cn('text-xs leading-relaxed text-foreground text-pretty', !note && 'sr-only')}>
          {note}
        </p>
      </div>
    </li>
  )
}

type Place = { name: string; into: string; join: string }

/** What a person who pressed "check" is still missing, in the order the steps are taken. */
function missingStep(me: TelegramAccess, place: Place) {
  if (!me.loggedIn) return 'Oturumun kapanmış görünüyor. Yeniden giriş yapıp tekrar dene.'
  if (!me.link) return "Telegram hesabın henüz bağlanmamış. Açılan Telegram sohbetinde Başlat'a bas, sonra yeniden dene."
  if (me.uncertain) return 'Telegram şu an üyeliğini doğrulayamadı. Sorun sende değil, birkaç dakika sonra yeniden dene.'
  return `${me.link.tgName} hesabı ${place.name.toLocaleLowerCase('tr-TR')} üyeleri arasında görünmüyor. Telegram'da bu hesapla katıldıktan sonra yeniden dene.`
}

function ConnectedAs({ me, url, label }: { me: TelegramAccess; url: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <span className="size-1.5 shrink-0 rounded-full bg-live" aria-hidden="true" />
        <span className="truncate">
          <span className="font-semibold text-foreground">{me.link?.tgName}</span> olarak bağlı
        </span>
      </span>
      <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
        {label}
      </a>
    </div>
  )
}

function Composer({ data, onSent }: { data: ChatResponse; onSent: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(e?: FormEvent) {
    e?.preventDefault()
    const message = text.trim()
    if (!message || pending) return
    startTransition(async () => {
      setError(null)
      const res = await sendChatMessage(message)
      if (res.ok) setText('')
      else setError(res.message ?? 'Mesaj gönderilemedi.')
      onSent()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5">
      <div className="flex items-end gap-2">
        <label htmlFor="live-chat-input" className="sr-only">
          Mesajın
        </label>
        <textarea
          id="live-chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (!isSubmitKey(e)) return
            e.preventDefault()
            submit()
          }}
          maxLength={500}
          rows={1}
          placeholder={`${data.me.link?.tgName ?? ''} olarak yaz…`}
          className="max-h-24 min-h-10 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          aria-label="Gönder"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </form>
  )
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <li className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs leading-relaxed text-muted-foreground text-pretty">{body}</p>
    </li>
  )
}

function Loading() {
  return (
    <li className="flex flex-1 items-center justify-center">
      <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Yükleniyor" />
    </li>
  )
}

function useStickToBottom(dep: unknown) {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [dep])
  return ref
}

function SiteBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 rounded bg-primary/10 px-1 text-[10px] font-semibold text-primary">
      <Globe className="size-2.5" aria-hidden="true" />
      site
    </span>
  )
}

type ModNote = { ok: boolean; text: string }

const modItem =
  'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-secondary disabled:opacity-50'

/** Moderators open this from the author's name: remove the message or silence its writer. */
function ModMenu({ message, up, onDone, children }: { message: ChatMessage; up: boolean; onDone: (note: ModNote) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const ref = useRef<HTMLSpanElement>(null)
  // Bot announcements have no writer behind them, so there is nobody to silence.
  const hasWriter = message.origin === 'telegram' || Boolean(message.userId)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const run = (action: ChatModAction, minutes = 0) =>
    startTransition(async () => {
      const res = await moderateChat(message.id, action, minutes)
      setOpen(false)
      onDone({ ok: res.ok, text: res.message ?? (res.ok ? 'Tamam.' : 'İşlem yapılamadı.') })
    })

  return (
    <span
      ref={ref}
      className="relative min-w-0"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return
        e.stopPropagation()
        setOpen(false)
      }}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${message.author}: moderatör işlemleri`}
        onClick={() => setOpen((v) => !v)}
        className="max-w-full truncate rounded underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-primary"
      >
        {children}
      </button>
      {open && (
        <span
          role="menu"
          aria-label={`${message.author} için işlemler`}
          className={cn('absolute left-0 z-20 flex w-48 flex-col rounded-lg border border-border bg-card p-1 shadow-xl', up ? 'bottom-full mb-1' : 'top-full mt-1')}
        >
          <button type="button" role="menuitem" disabled={pending} onClick={() => run('delete')} className={cn(modItem, 'text-destructive')}>
            <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
            Mesajı sil
          </button>
          {hasWriter &&
            CHAT_MUTE_OPTIONS.map((o) => (
              <button key={o.minutes} type="button" role="menuitem" disabled={pending} onClick={() => run('mute', o.minutes)} className={modItem}>
                <VolumeX className="size-3.5 shrink-0" aria-hidden="true" />
                {o.label}
              </button>
            ))}
          {hasWriter && (
            <button type="button" role="menuitem" disabled={pending} onClick={() => run('unmute')} className={modItem}>
              <Volume2 className="size-3.5 shrink-0" aria-hidden="true" />
              Susturmayı kaldır
            </button>
          )}
        </span>
      )}
    </span>
  )
}

function ChatPanel({
  data,
  onRefresh,
  onRecheck,
}: {
  data: ChatResponse | undefined
  onRefresh: () => void
  onRecheck: () => Promise<TelegramAccess>
}) {
  const listRef = useStickToBottom(data?.messages.at(-1)?.id)
  const telegramUrl = useTelegramUrl()
  const inviteUrl = data?.inviteUrl ?? telegramUrl
  const locked = Boolean(data?.configured && data.locked)
  const isMod = Boolean(data?.me.mod)
  const [modNote, setModNote] = useState<ModNote | null>(null)
  const total = data?.messages.length ?? 0

  return (
    <>
      {data?.pinned && !locked && (
        <div className="flex items-start gap-2 border-b border-border bg-primary/5 px-4 py-2.5 text-xs">
          <Pin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <p className="line-clamp-3 leading-relaxed text-foreground">
            <span className="font-semibold text-primary">Sabit: </span>
            {data.pinned}
          </p>
        </div>
      )}

      <ol ref={listRef} aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 no-scrollbar">
        {!data ? (
          <Loading />
        ) : locked ? (
          <JoinGate
            me={data.me}
            inviteUrl={inviteUrl}
            place={{ name: 'Sohbet grubu', into: 'sohbet grubuna', join: 'Sohbete katıl' }}
            onRecheck={onRecheck}
          />
        ) : !data.configured || data.messages.length === 0 ? (
          <EmptyState
            title={data.configured ? 'Henüz mesaj yok' : 'Sohbet yakında burada'}
            body={
              data.configured
                ? 'Telegram grubuna yazılan mesajlar burada anında görünecek.'
                : 'Telegram sohbet grubumuz bağlandığında konuşmalar burada canlı akacak.'
            }
          />
        ) : (
          data.messages.map((m, i) => (
            <li key={m.id} className="animate-slide-in flex flex-col gap-0.5 text-sm leading-relaxed has-[[role=menu]]:relative has-[[role=menu]]:z-10">
              <span className="flex items-center gap-1.5 text-xs">
                {m.userId ? <MemberAvatar userId={m.userId} name={m.author} size="xs" className="mr-0.5" /> : null}
                {isMod ? (
                  <ModMenu
                    message={m}
                    up={total > 6 && i >= total - 5}
                    onDone={(note) => {
                      setModNote(note)
                      onRefresh()
                    }}
                  >
                    <MemberName userId={m.userId} className={m.origin === 'site' ? 'text-primary' : 'text-accent'}>{m.author}</MemberName>
                  </ModMenu>
                ) : (
                  <MemberName userId={m.userId} className={m.origin === 'site' ? 'text-primary' : 'text-accent'}>{m.author}</MemberName>
                )}
                <MemberBadge userId={m.userId} />
                <MemberRank userId={m.userId} />
                {m.origin === 'site' && <SiteBadge />}
                <time dateTime={m.createdAt} className="ml-auto text-[10px] text-muted-foreground tabular-nums">
                  {timeFormat.format(new Date(m.createdAt))}
                </time>
              </span>
              {m.media?.type === 'photo' && (
                <a href={m.media.url} target="_blank" rel="noopener noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Proxied Telegram file, not a static asset. */}
                  <img src={m.media.url} alt={`${m.author} paylaşımı`} loading="lazy" className="max-h-72 w-full rounded-lg border border-border object-contain" />
                </a>
              )}
              {m.media?.type === 'animation' && (
                <video src={m.media.url} autoPlay loop muted playsInline className="max-h-72 w-full rounded-lg border border-border object-contain" />
              )}
              {m.media?.type === 'video' && (
                <video src={m.media.url} controls preload="metadata" playsInline className="max-h-72 w-full rounded-lg border border-border bg-background object-contain" />
              )}
              {m.text && <ChatText text={m.text} />}
              {m.buttons?.length ? <ChatButtons buttons={m.buttons} /> : null}
            </li>
          ))
        )}
      </ol>

      {data && !locked && (
        <div className="flex flex-col gap-2 border-t border-border p-3">
          {isMod && (
            <p role="status" className={cn('text-xs leading-relaxed', modNote ? (modNote.ok ? 'text-foreground' : 'text-destructive') : 'text-muted-foreground')}>
              {modNote ? modNote.text : 'Moderatörsün: mesajı silmek ya da yazanı susturmak için kullanıcı adına tıkla.'}
            </p>
          )}
          {data.configured && data.me.joined ? (
            <>
              <Composer data={data} onSent={onRefresh} />
              <ConnectedAs me={data.me} url={inviteUrl} label={"Telegram'da aç"} />
            </>
          ) : (
            <a href={inviteUrl} target="_blank" rel="noopener noreferrer" className={primaryCta}>
              <UserPlus className="size-4" aria-hidden="true" />
              Sohbete katıl
            </a>
          )}
        </div>
      )}
    </>
  )
}

function CommentList({ comments }: { comments: ChannelComment[] }) {
  if (!comments.length) return <p className="text-xs text-muted-foreground">İlk yorumu sen yap.</p>
  return (
    <ul className="flex flex-col gap-2">
      {comments.map((c) => (
        <li key={c.id} className="flex flex-col gap-0.5 text-xs leading-relaxed">
          <span className="flex items-center gap-1.5">
            <MemberName userId={c.userId} className={c.origin === 'site' ? 'text-primary' : 'text-accent'}>{c.author}</MemberName>
            <MemberBadge userId={c.userId} />
            <MemberRank userId={c.userId} />
            {c.origin === 'site' && <SiteBadge />}
            <time dateTime={c.createdAt} className="ml-auto text-[10px] text-muted-foreground tabular-nums">
              {timeFormat.format(new Date(c.createdAt))}
            </time>
          </span>
          <span className="break-words text-foreground">{c.text}</span>
        </li>
      ))}
    </ul>
  )
}

function CommentComposer({ slug, post, onSent }: { slug: BroadcastSlug; post: ChannelPost; onSent: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const inputId = `comment-${slug}-${post.id}`

  if (!post.commentable) {
    return (
      <a href={`${post.url}?comment=1`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-accent underline-offset-2 hover:underline">
        {"Telegram'da yorum yap"}
      </a>
    )
  }

  function submit(e?: FormEvent) {
    e?.preventDefault()
    const message = text.trim()
    if (!message || pending) return
    startTransition(async () => {
      setError(null)
      const res = await sendChannelCommentAction(slug, post.id, message)
      if (res.ok) setText('')
      else setError(res.message ?? 'Yorum gönderilemedi.')
      onSent()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex items-end gap-1.5">
        <label htmlFor={inputId} className="sr-only">
          Yorumun
        </label>
        <textarea
          id={inputId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (!isSubmitKey(e)) return
            e.preventDefault()
            submit()
          }}
          maxLength={500}
          rows={1}
          placeholder="Yorum yaz…"
          className="max-h-20 min-h-9 flex-1 resize-none rounded-lg border border-input bg-background px-2.5 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          aria-label="Yorumu gönder"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Send className="size-3.5" aria-hidden="true" />}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </form>
  )
}

function PostCard({ slug, post, onRefresh }: { slug: BroadcastSlug; post: ChannelPost; onRefresh: () => void }) {
  const [open, setOpen] = useState(false)
  const threadId = `thread-${slug}-${post.id}`

  return (
    <li className="animate-slide-in flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-sm leading-relaxed">
      {post.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- Telegram CDN images are short-lived, so they skip next/image optimization.
        <img src={post.photo} alt="" loading="lazy" className="max-h-44 w-full rounded-lg object-cover" />
      )}
      {post.text && <p className="whitespace-pre-line break-words text-foreground">{post.text}</p>}
      <span className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        {post.createdAt ? (
          <time dateTime={post.createdAt} className="tabular-nums">
            {dateTimeFormat.format(new Date(post.createdAt))}
          </time>
        ) : (
          <span />
        )}
        <a href={post.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold hover:text-foreground">
          {"Telegram'da gör"}
          <ExternalLink className="size-2.5" aria-hidden="true" />
        </a>
      </span>

      <div className="border-t border-border pt-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={threadId}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <MessageCircle className="size-3.5" aria-hidden="true" />
          {post.comments.length ? `${post.comments.length} yorum` : 'Yorum yap'}
          <ChevronDown className={cn('ml-auto size-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </button>
        {open && (
          <div id={threadId} className="mt-2.5 flex flex-col gap-2.5">
            <CommentList comments={post.comments} />
            <CommentComposer slug={slug} post={post} onSent={onRefresh} />
          </div>
        )}
      </div>
    </li>
  )
}

function ChannelPanel({
  slug,
  data,
  onRefresh,
  onRecheck,
}: {
  slug: BroadcastSlug
  data: ChannelFeed | undefined
  onRefresh: () => void
  onRecheck: () => Promise<TelegramAccess>
}) {
  const listRef = useStickToBottom(`${slug}:${data?.locked}:${data?.posts.at(-1)?.id}`)
  const telegramUrl = useTelegramUrl()
  const label = BROADCAST_CHANNELS.find((c) => c.slug === slug)!.title
  const name = label.charAt(0).toLocaleUpperCase('tr-TR') + label.slice(1)

  return (
    <>
      <ol ref={listRef} aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-4 no-scrollbar">
        {!data ? (
          <Loading />
        ) : !data.configured ? (
          <EmptyState title={`${name} yakında burada`} body="Kanalımız bağlandığında paylaşımlar burada görünecek." />
        ) : data.locked ? (
          <JoinGate
            me={data.me}
            inviteUrl={data.inviteUrl ?? telegramUrl}
            place={{ name, into: `${label.toLocaleLowerCase('tr-TR')}na`, join: 'Kanala katıl' }}
            onRecheck={onRecheck}
          />
        ) : data.posts.length === 0 ? (
          <EmptyState title="Henüz paylaşım yok" body="Kanala atılan yeni paylaşımlar burada görünecek." />
        ) : (
          data.posts.map((p) => <PostCard key={p.id} slug={slug} post={p} onRefresh={onRefresh} />)
        )}
      </ol>

      {data?.configured && !data.locked && data.inviteUrl && (
        <div className="border-t border-border p-3">
          <ConnectedAs me={data.me} url={data.inviteUrl} label={"Kanalı Telegram'da aç"} />
        </div>
      )}
    </>
  )
}

function mediaStore(query: string) {
  return {
    subscribe(onChange: () => void) {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    matches: () => window.matchMedia(query).matches,
  }
}
const XL = mediaStore('(min-width: 1280px)')
const LG = mediaStore('(min-width: 1024px)')
const never = () => false

export function LiveRail() {
  const telegramUrl = useTelegramUrl()
  const [tab, setTab] = useState<ChatTab>('sohbet')
  const [mobileOpen, setMobileOpen] = useState(false)
  const isDesktopRail = useSyncExternalStore(XL.subscribe, XL.matches, never)
  const isSideRail = useSyncExternalStore(LG.subscribe, LG.matches, never)
  // On a game page the rail starts closed so the table gets the full width; the Sohbet button opens it beside the page.
  const gamePage = /^\/oyunlar\/(?!canli(\/|$))[^/]+/.test(usePathname() ?? '')
  const railVisible = (isDesktopRail && !gamePage) || mobileOpen
  // Only the phone sheet takes the screen over; a side rail leaves the page under it usable.
  const sheet = mobileOpen && !isSideRail
  const closeRef = useRef<HTMLButtonElement>(null)
  const chat = useChatFeed(railVisible && tab === 'sohbet')
  const channel = useChannelFeed(railVisible && tab !== 'sohbet' ? tab : null)
  const recheck = useAccessRecheck()

  const subtitle =
    tab === 'sohbet'
      ? chat.data?.configured
        ? chat.data.members != null
          ? `${chat.data.members.toLocaleString('tr-TR')} üye`
          : 'Canlı'
        : 'Yakında'
      : channel.data?.configured
        ? `@${channel.data.username}`
        : 'Yakında'
  const isLive = tab === 'sohbet' ? chat.data?.configured : channel.data?.configured

  useEffect(() => {
    const open = () => setMobileOpen(true)
    window.addEventListener(OPEN_CHAT_EVENT, open)
    return () => window.removeEventListener(OPEN_CHAT_EVENT, open)
  }, [])

  useEffect(() => {
    if (!sheet) return
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [sheet])

  // The Sohbet button leaves the page once the rail is open, so keyboard focus moves into the rail with it.
  const openFromButton = () => {
    setMobileOpen(true)
    requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }))
  }

  return (
    <>
    {!mobileOpen && (
      <button
        type="button"
        data-chat-toggle
        onClick={openFromButton}
        className={cn(
          'fixed bottom-5 right-5 z-30 hidden items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground shadow-lg transition-opacity hover:opacity-90 lg:flex',
          !gamePage && 'xl:hidden',
        )}
      >
        <MessagesSquare className="size-4" aria-hidden="true" />
        Sohbet
      </button>
    )}
    {sheet && (
      <button
        type="button"
        tabIndex={-1}
        aria-label="Sohbeti kapat"
        onClick={() => setMobileOpen(false)}
        className="animate-in fade-in fixed inset-0 z-50 bg-background/60 backdrop-blur-sm lg:hidden"
      />
    )}
    <aside
      data-live-rail
      data-open={mobileOpen ? '' : undefined}
      aria-label="Telegram canlı sohbet"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-accent/40 bg-surface shadow-2xl',
        'lg:top-0 lg:left-auto lg:h-auto lg:w-80 lg:rounded-none lg:border-t-0 lg:border-l lg:border-border xl:shadow-none',
        !gamePage && 'xl:z-30 xl:flex',
        mobileOpen ? 'animate-in slide-in-from-bottom flex pb-[env(safe-area-inset-bottom)] duration-300 lg:animate-none lg:pb-0' : 'hidden',
      )}
    >
      <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border lg:hidden" aria-hidden="true" />
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4 lg:h-16">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Send className="size-4" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-semibold text-foreground">Telegram Canlı</span>
          <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <span className={cn('size-1.5 shrink-0 rounded-full', isLive ? 'animate-glow bg-live' : 'bg-muted-foreground')} aria-hidden="true" />
            {subtitle}
          </span>
        </span>
        <a
          href={(tab === 'sohbet' ? chat.data?.inviteUrl : channel.data?.inviteUrl) ?? telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-accent/40 px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
          {/* Beside the close button the side rail has no room for the label next to its title. */}
          <span className={cn('lg:sr-only', !gamePage && 'xl:not-sr-only')}>{tab === 'sohbet' ? "Telegram'da izle" : 'Kanalı aç'}</span>
        </a>
        <button
          ref={closeRef}
          type="button"
          data-chat-close
          onClick={() => setMobileOpen(false)}
          aria-label="Sohbeti kapat"
          className={cn(
            'flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
            !gamePage && 'xl:hidden',
          )}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div role="tablist" aria-label="Telegram kanalları" className="grid shrink-0 grid-cols-4 gap-1 border-b border-border p-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const selected = tab === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tg-tab-${id}`}
              aria-selected={selected}
              aria-controls="tg-tabpanel"
              onClick={() => setTab(id)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-semibold leading-tight transition-colors',
                selected ? 'bg-accent/15 text-accent' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id="tg-tabpanel" aria-labelledby={`tg-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === 'sohbet' ? (
          <ChatPanel data={chat.data} onRefresh={() => chat.mutate()} onRecheck={() => recheck(CHAT_FEED_KEY)} />
        ) : (
          <ChannelPanel
            key={tab}
            slug={tab}
            data={channel.data}
            onRefresh={() => channel.mutate()}
            onRecheck={() => recheck(channelFeedKey(tab))}
          />
        )}
      </div>
    </aside>
    </>
  )
}
