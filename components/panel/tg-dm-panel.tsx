'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import useSWR from 'swr'
import { Bold, Code, EyeOff, ImagePlus, Italic, Link2, Smile, Strikethrough, Underline, X } from 'lucide-react'
import { askConfirm } from '@/components/panel/confirm-dialog'
import { Card, btn, btnGhost, input, useAction } from '@/components/panel/tg-hub-ui'
import { uploadPostMedia } from '@/components/panel/tg-post-fields'
import { when } from '@/components/panel/tg-post-ui'
import { ButtonRows } from '@/components/panel/tg-button-rows'
import { EmojiPanel } from '@/components/panel/tg-emoji-panel'
import { RICH } from '@/components/panel/tg-post-preview'
import { dmSeedAction, dmSourcesAction, sendBroadcast, stopBroadcast, testBroadcastAction } from '@/app/panel/tg-hub-actions'
import { buttonLayout, type PostButton } from '@/lib/tg-buttons'
import {
  DM_AUDIENCES,
  DM_BUTTON_MAX,
  DM_CAPTION_MAX,
  DM_SOURCE_KINDS,
  DM_TEXT_MAX,
  isDmSourceKind,
  type BroadcastRow,
  type DmAudience,
  type DmButton,
  type DmDraft,
  type DmPanelData,
  type DmSourceKind,
} from '@/lib/tg-hub-shared'
import { cleanTgHtml, isoToLocal, mediaUrl } from '@/lib/tg-posts-shared'
import { cn } from '@/lib/utils'

type Bot = { id: number; name: string; username: string }
type MediaKind = 'photo' | 'video' | 'gif'

const fieldLabel = 'flex flex-col gap-1 text-xs text-muted-foreground'
const audienceLabel = (value: DmAudience) => DM_AUDIENCES.find((a) => a.value === value)?.label ?? 'Herkes'
const plainLength = (html: string) => {
  const el = typeof document === 'undefined' ? null : document.createElement('div')
  if (!el) return html.replace(/<[^>]*>/g, '').trim().length
  el.innerHTML = html.replace(/<[^>]*>/g, '')
  return (el.textContent ?? '').trim().length
}
const kindOfPath = (path: string | null): MediaKind | null => {
  if (!path) return null
  if (/\.mp4$/i.test(path)) return 'video'
  if (/\.gif$/i.test(path)) return 'gif'
  return 'photo'
}
const STYLE_CLASS: Record<string, string> = {
  primary: 'bg-[#3390ec] text-[#ffffff]',
  success: 'bg-[#31b545] text-[#ffffff]',
  danger: 'bg-[#e53935] text-[#ffffff]',
}

/** The message as it lands in the member's private chat with the bot. */
function DmPreview({ text, media, buttons }: { text: string; media: { path: string; kind: MediaKind } | null; buttons: DmButton[] }) {
  const shown = buttons.filter((b) => b.text.trim() && b.url.trim())
  const rows = buttonLayout(shown)
  const html = cleanTgHtml(text).replace(/<tg-emoji[^>]*>([\s\S]*?)<\/tg-emoji>/g, '$1')
  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-hidden rounded-2xl rounded-bl-md border border-border bg-card">
        {media &&
          (media.kind === 'photo' ? (
            // eslint-disable-next-line @next/next/no-img-element -- private Blob file served through the panel's own route
            <img src={mediaUrl(media.path)} alt="Duyuru görseli" className="max-h-72 w-full object-cover" />
          ) : (
            <video src={mediaUrl(media.path)} className="max-h-72 w-full bg-foreground/5 object-cover" autoPlay loop muted playsInline aria-label="Duyuru videosu" />
          ))}
        {text.trim() ? (
          <div className={cn(RICH, 'px-3 py-2 text-sm leading-relaxed text-foreground')} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className="px-3 py-2 text-sm text-muted-foreground">Duyuru metni burada görünecek.</p>
        )}
      </div>
      {rows.map((row, i) => (
        <div key={i} className="flex gap-1">
          {row.map((b, j) => (
            <span key={j} className={cn('min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-center text-sm font-medium', b.style ? STYLE_CLASS[b.style] : 'bg-foreground/10 text-foreground')}>
              {b.text.trim()}
            </span>
          ))}
        </div>
      ))}
      <span className="truncate rounded-lg bg-foreground/10 px-2 py-2 text-center text-sm font-medium text-foreground">Bildirimleri kapat</span>
    </div>
  )
}

const TOOLS = [
  { label: 'Kalın', icon: Bold, open: '<b>', close: '</b>' },
  { label: 'Eğik', icon: Italic, open: '<i>', close: '</i>' },
  { label: 'Altı çizili', icon: Underline, open: '<u>', close: '</u>' },
  { label: 'Üstü çizili', icon: Strikethrough, open: '<s>', close: '</s>' },
  { label: 'Kod (dokununca kopyalanır)', icon: Code, open: '<code>', close: '</code>' },
  { label: 'Gizli yazı', icon: EyeOff, open: '<tg-spoiler>', close: '</tg-spoiler>' },
] as const

/** Picks a record (tournament, campaign, product, sponsor) and turns it into an editable starting draft. */
function SourcePicker({ onSeed }: { onSeed: (seed: { text: string; buttons: DmButton[] }) => void }) {
  const [kind, setKind] = useState<DmSourceKind>('turnuva')
  const [id, setId] = useState('')
  const [pending, start] = useTransition()
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null)
  const { data: options = [], isLoading } = useSWR(['dm-sources', kind], () => dmSourcesAction(kind))

  const load = () =>
    start(async () => {
      const result = await dmSeedAction(kind, id)
      setNote({ ok: result.ok, message: result.message })
      if (result.ok && result.seed) onSeed(result.seed)
    })

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3">
      <span className="text-sm font-semibold text-foreground">Hazır taslakla başla</span>
      <span className="text-xs leading-relaxed text-muted-foreground">
        Bir turnuva, kampanya, bonus, market ürünü ya da sponsor seç. Yazı ve butonlar kendiliğinden dolar; göndermeden önce her şeyi değiştirebilirsin. Taslak gelince yazdıkların silinir.
      </span>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
        <select
          aria-label="Kayıt türü"
          className={input}
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as DmSourceKind)
            setId('')
          }}
        >
          {DM_SOURCE_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
        <select aria-label="Kayıt" className={input} value={id} onChange={(e) => setId(e.target.value)} disabled={isLoading || !options.length}>
          <option value="">{isLoading ? 'Yükleniyor…' : options.length ? 'Kayıt seç' : 'Bu türde kayıt yok'}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <button type="button" className={btnGhost} disabled={!id || pending} onClick={load}>
          {pending ? 'Getiriliyor…' : 'Taslağı getir'}
        </button>
      </div>
      {note && (
        <p role="status" className={cn('text-xs', note.ok ? 'text-success' : 'text-destructive')}>
          {note.message}
        </p>
      )}
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0" aria-label={title}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  )
}

function Composer({ data, bots }: { data: DmPanelData; bots: Bot[] }) {
  const params = useSearchParams()
  const handed = params.get('dm')
  const [text, setText] = useState('')
  const [media, setMedia] = useState<{ path: string; kind: MediaKind } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [buttons, setButtons] = useState<DmButton[]>([])
  const [buttonsKey, setButtonsKey] = useState(0)
  const [picking, setPicking] = useState(false)
  const [audience, setAudience] = useState<DmAudience>('all')
  const [scheduled, setScheduled] = useState(false)
  const [at, setAt] = useState('')
  const [testChat, setTestChat] = useState(data.testChat)
  const [handedNote, setHandedNote] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const send = useAction()
  const test = useAction()

  const applySeed = (seed: { text: string; buttons: DmButton[] }) => {
    setText(seed.text)
    setButtons(seed.buttons)
    setButtonsKey((k) => k + 1)
  }

  const [handedKind, handedId] = (handed ?? '').split(':')
  useSWR(handed && isDmSourceKind(handedKind) && handedId ? ['dm-handed', handed] : null, () => dmSeedAction(handedKind, decodeURIComponent(handedId)), {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    onSuccess: (result) => {
      if (result.ok && result.seed) applySeed(result.seed)
      setHandedNote(result.message)
    },
  })

  const limit = media ? DM_CAPTION_MAX : DM_TEXT_MAX
  const length = plainLength(text)
  const tooLong = length > limit
  const filled = buttons.filter((b) => b.text.trim() && b.url.trim())
  const tooManyButtons = filled.length > DM_BUTTON_MAX
  const reach = data.audiences[audience] ?? 0
  const draft: DmDraft = { text, html: true, photoPath: media?.path ?? null, buttons: filled, audience, sendAt: scheduled ? at : null }
  const blocked = !data.botReady || uploading || length < 3 || tooLong || tooManyButtons

  const wrap = (open: string, close: string) => {
    const el = area.current
    if (!el) return
    const { selectionStart: a, selectionEnd: b } = el
    const next = text.slice(0, a) + open + text.slice(a, b) + close + text.slice(b)
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + open.length, b + open.length)
    })
  }
  const insert = (piece: string) => {
    const el = area.current
    const a = el?.selectionStart ?? text.length
    const b = el?.selectionEnd ?? text.length
    setText(text.slice(0, a) + piece + text.slice(b))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(a + piece.length, a + piece.length)
    })
  }
  const addLink = () => {
    const url = window.prompt('Link adresi (https:// ile)')
    if (!url) return
    if (!/^https?:\/\//i.test(url.trim())) return setUploadError('Link https:// ya da http:// ile başlamalı.')
    wrap(`<a href="${url.trim().replace(/"/g, '%22')}">`, '</a>')
  }

  const pick = async (picked: File | undefined) => {
    if (!picked) return
    setUploadError(null)
    if (!/^(image\/(jpeg|png|webp|gif)|video\/mp4)$/.test(picked.type)) return setUploadError('Görsel (JPG, PNG, WEBP), GIF ya da MP4 video yükleyebilirsin.')
    setUploading(true)
    try {
      const item = await uploadPostMedia(picked)
      if (item.kind === 'file') throw new Error('Bu dosya görsel ya da video olarak gönderilemiyor.')
      setMedia({ path: item.path, kind: item.kind === 'photo' ? kindOfPath(item.path) ?? 'photo' : item.kind })
    } catch (error) {
      setUploadError(String((error as Error).message))
    } finally {
      setUploading(false)
      if (file.current) file.current.value = ''
    }
  }

  const submit = () => {
    const question = scheduled
      ? `Duyuru ${at.replace('T', ' ')} (Türkiye saati) için zamanlanacak. "${audienceLabel(audience)}" kitlesinde şu an ${reach} kişi var. Onaylıyor musun?`
      : `Bu mesaj "${audienceLabel(audience)}" kitlesindeki ${reach} kişiye şimdi gidecek ve geri alınamaz. Emin misin?`
    void askConfirm(question).then((ok) => {
      if (!ok) return
      send.run(async () => {
        const result = await sendBroadcast(draft)
        if (result.ok) {
          setText('')
          setMedia(null)
          setButtons([])
          setButtonsKey((k) => k + 1)
          setScheduled(false)
        }
        return result
      })
    })
  }

  return (
    <Card
      title="DM duyuru hazırla"
      hint={'Duyuru, Telegram hesabını siteye bağlamış ve botu engellememiş bütün üyelere Canlı Sohbet botundan özel mesaj olarak gider. Her mesajın altına "Bildirimleri kapat" butonu kendiliğinden eklenir. Haftada 1-2 duyurudan fazlası şikâyete ve botun engellenmesine yol açar.'}
    >
      {!data.botReady && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          Canlı Sohbet botu bağlı değil. Duyurular o bottan gittiği için önce Canlı Sohbet sekmesinden botu bağla.
        </p>
      )}
      {handedNote && (
        <p role="status" className="rounded-lg border border-border bg-muted p-3 text-sm text-foreground">
          {handedNote}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Step n={1} title="Mesajı yaz">
          <SourcePicker onSeed={applySeed} />
          <div className={fieldLabel}>
            <span className="flex items-center justify-between gap-2">
              <label htmlFor="dm-text">Duyuru metni</label>
              <span className={tooLong ? 'font-semibold text-destructive' : ''}>
                {length} / {limit}
              </span>
            </span>
            <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Yazı biçimi">
              {TOOLS.map((t) => (
                <button key={t.label} type="button" title={t.label} aria-label={t.label} className={`${btnGhost} size-9 p-0`} onClick={() => wrap(t.open, t.close)}>
                  <t.icon className="size-4" aria-hidden="true" />
                </button>
              ))}
              <button type="button" title="Link ekle" aria-label="Link ekle" className={`${btnGhost} size-9 p-0`} onClick={addLink}>
                <Link2 className="size-4" aria-hidden="true" />
              </button>
              <button type="button" title="Emoji ekle" aria-label="Emoji ekle" aria-expanded={picking} className={`${btnGhost} gap-1.5`} onClick={() => setPicking((v) => !v)}>
                <Smile className="size-4" aria-hidden="true" />
                Emoji
              </button>
            </div>
            {picking && (
              <EmojiPanel
                bots={bots}
                onEmoji={(emoji) => insert(emoji)}
                onPremium={(id, emoji) => insert(`<tg-emoji emoji-id="${id}">${emoji}</tg-emoji>`)}
                onClose={() => setPicking(false)}
              />
            )}
            <textarea
              id="dm-text"
              ref={area}
              className="min-h-40 rounded-lg border border-border bg-background p-3 font-mono text-sm leading-relaxed text-foreground"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <span>Yazıyı seçip yukarıdaki düğmeye bas. Premium emoji, Telegram Premium hesabı olan botlarda çıkar; yoksa yerine normal emoji görünür.</span>
            {tooLong && media && <span className="text-destructive">Görselli/videolu mesajda Telegram en fazla {DM_CAPTION_MAX} karaktere izin veriyor. Metni kısalt ya da dosyayı kaldır.</span>}
          </div>
          </Step>

          <Step n={2} title="Dosya ve butonlar (isteğe bağlı)">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">Görsel, GIF ya da video (isteğe bağlı, tek dosya)</span>
            <div className="flex flex-wrap items-center gap-2">
              <label className={`${btnGhost} cursor-pointer gap-1.5 focus-within:ring-2 focus-within:ring-ring`}>
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" className="sr-only" disabled={uploading} onChange={(e) => void pick(e.target.files?.[0])} />
                <ImagePlus className="size-4" aria-hidden="true" />
                {uploading ? 'Yükleniyor…' : media ? 'Dosyayı değiştir' : 'Dosya ekle'}
              </label>
              {media && (
                <button type="button" className={`${btnGhost} gap-1.5`} onClick={() => setMedia(null)}>
                  <X className="size-4" aria-hidden="true" />
                  Kaldır
                </button>
              )}
            </div>
            {uploadError && (
              <p role="alert" className="text-xs text-destructive">
                {uploadError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <ButtonRows
              key={buttonsKey}
              name="dm-buttons"
              legend="Butonlar (renk, premium emoji, yan yana)"
              initial={buttons as PostButton[]}
              onChange={(rows) => setButtons(rows.map((b) => ({ text: b.text, url: b.url, style: b.style, emoji: b.emoji, beside: b.beside })))}
            />
            {tooManyButtons && <span className="text-xs text-destructive">DM duyurusunda en fazla {DM_BUTTON_MAX} buton olabilir.</span>}
          </div>
          </Step>

          <Step n={3} title="Kime ve ne zaman">
          <div className="grid gap-3 md:grid-cols-2">
          <label className={fieldLabel}>
            Kime gitsin
            <select className={input} value={audience} onChange={(e) => setAudience(e.target.value as DmAudience)}>
              {DM_AUDIENCES.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label} ({data.audiences[a.value] ?? 0} kişi)
                </option>
              ))}
            </select>
            <span>{DM_AUDIENCES.find((a) => a.value === audience)?.hint} Duyuruları kapatan ve botu engelleyen üyeler hiçbir kitlede sayılmaz.</span>
          </label>

          <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <label className="flex items-center gap-3 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={scheduled}
                onChange={(e) => {
                  setScheduled(e.target.checked)
                  if (e.target.checked && !at) setAt(isoToLocal(Date.now() + 60 * 60 * 1000))
                }}
              />
              İleri bir saate zamanla
            </label>
            {scheduled && (
              <label className={fieldLabel}>
                Gönderim zamanı (Türkiye saati)
                <input type="datetime-local" className={input} value={at} onChange={(e) => setAt(e.target.value)} />
                <span>
                  Dakikası dakikasına garanti yok: sitede dakikalık zamanlayıcı çalışmıyor. Duyuru, bu saatten sonraki ilk site ziyaretinde ya da ilk Telegram bildiriminde çıkar. Kitle o an yeniden
                  sayılır.
                </span>
              </label>
            )}
          </div>
          </div>
          </Step>

          <Step n={4} title="Dene ve gönder">
          <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <label className={fieldLabel}>
              Önce bana gönder: Telegram kullanıcı adın (@ad)
              <span className="flex flex-col gap-2 sm:flex-row">
                <input className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Örnek: @alkanka" value={testChat} onChange={(e) => setTestChat(e.target.value)} />
                <button type="button" className={`${btnGhost} shrink-0`} disabled={blocked || test.pending || !testChat.trim()} onClick={() => test.run(() => testBroadcastAction({ ...draft, sendAt: null }, testChat))}>
                  {test.pending ? 'Gönderiliyor…' : 'Önce bana gönder'}
                </button>
              </span>
              <span>Mesaj sadece bu hesaba gider, listeye yazılmaz. Canlı Sohbet botuna daha önce /start yazmış olman gerekir. Denemedeki “Bildirimleri kapat” butonu bir şey yapmaz.</span>
            </label>
            {test.note}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={btn} disabled={blocked || send.pending || (scheduled && !at)} onClick={submit}>
              {send.pending ? 'Kaydediliyor…' : scheduled ? 'Duyuruyu zamanla' : `Duyuruyu gönder (${reach} kişi)`}
            </button>
            <span className="text-xs text-muted-foreground">
              {audienceLabel(audience)}
              {scheduled && at ? ` · ${at.replace('T', ' ')}` : ' · hemen'}
            </span>
            {send.note}
          </div>
          </Step>
        </div>

        <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
          <span className="text-xs font-semibold text-muted-foreground">Önizleme</span>
          <div className="rounded-xl bg-muted p-3">
            <DmPreview text={text} media={media} buttons={filled} />
          </div>
        </div>
      </div>
    </Card>
  )
}

function statusText(b: BroadcastRow) {
  if (b.status === 'done') return `Bitti${b.finishedAt ? ` · ${when(b.finishedAt)}` : ''}`
  if (b.status === 'cancelled') return 'Durduruldu'
  if (b.status === 'sending') return 'Gönderiliyor'
  return b.sendAt ? `Zamanlandı · ${when(b.sendAt)}` : 'Sırada'
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col rounded-lg bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  )
}

function BroadcastItem({ b }: { b: BroadcastRow }) {
  const stop = useAction()
  const live = b.status === 'queued' || b.status === 'sending'
  const waiting = b.status === 'queued'
  const handled = b.sent + b.blocked + b.failed
  const left = Math.max(0, b.total - handled)
  const percent = b.total > 0 ? Math.min(100, Math.round((handled / b.total) * 100)) : 0
  const media = kindOfPath(b.photoPath)
  const body = b.html ? cleanTgHtml(b.text).replace(/<tg-emoji[^>]*>([\s\S]*?)<\/tg-emoji>/g, '$1') : null
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-foreground">{statusText(b)}</span>
          <span className="text-xs text-muted-foreground">
            {audienceLabel(b.audience)}
            {media ? ` · ${media === 'photo' ? 'görselli' : media === 'gif' ? 'GIF’li' : 'videolu'}` : ''}
            {b.buttons.length ? ` · ${b.buttons.length} buton` : ''}
            {b.author ? ` · ${b.author}` : ''} · hazırlandı {when(b.createdAt)}
          </span>
        </div>
        {live && (
          <button
            type="button"
            className="shrink-0 text-xs font-medium text-destructive hover:underline disabled:opacity-50"
            disabled={stop.pending}
            onClick={() => {
              void askConfirm(waiting ? 'Bu duyuru hiç gönderilmeden iptal edilsin mi?' : 'Gönderim durdurulsun mu? O ana kadar gidenler geri alınamaz.').then((ok) => {
                if (ok) stop.run(() => stopBroadcast(b.id))
              })
            }}
          >
            {stop.pending ? 'Durduruluyor…' : waiting ? 'İptal et' : 'Durdur'}
          </button>
        )}
      </div>
      {body !== null ? (
        <div className={cn(RICH, 'line-clamp-3 text-sm leading-relaxed text-foreground')} dangerouslySetInnerHTML={{ __html: body }} />
      ) : (
        <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{b.text}</p>
      )}
      {waiting ? (
        <p className="text-xs text-muted-foreground">Kitlede şu an {b.total} kişi var; gönderim başlarken yeniden sayılır.</p>
      ) : (
        <>
          {b.status === 'sending' && (
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Gönderim ilerlemesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
          )}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Ulaştı" value={b.sent} />
            <Stat label="Botu engellemiş" value={b.blocked} />
            <Stat label="Başarısız" value={b.failed} />
            <Stat label={b.status === 'cancelled' ? 'Gönderilmedi' : 'Kalan'} value={left} />
          </dl>
        </>
      )}
      {b.note && <p className="text-xs text-destructive">{b.note}</p>}
      {stop.note}
    </li>
  )
}

/** Takes only what it shows, so an account limited to posting is never sent moderation data. */
export function DmPanel({ data, bots = [] }: { data: DmPanelData; bots?: Bot[] }) {
  const router = useRouter()
  const sending = data.broadcasts.some((b) => b.status === 'sending' || (b.status === 'queued' && !b.sendAt))
  useEffect(() => {
    if (!sending) return
    const timer = setInterval(() => router.refresh(), 4000)
    return () => clearInterval(timer)
  }, [sending, router])
  return (
    <div className="flex flex-col gap-4">
      <Composer data={data} bots={bots} />
      <Card title={`Duyurular ve sonuçları (${data.broadcasts.length})`} hint="“Botu engellemiş” sayılan üyeler bir sonraki duyuruda listeden düşer; bota yeniden yazarlarsa geri gelirler. “Başarısız” Telegram’ın başka bir nedenle kabul etmediği gönderimlerdir.">
        {data.broadcasts.length ? (
          <ul className="flex flex-col gap-2">
            {data.broadcasts.map((b) => (
              <BroadcastItem key={b.id} b={b} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Henüz duyuru yok.</p>
        )}
      </Card>
    </div>
  )
}
