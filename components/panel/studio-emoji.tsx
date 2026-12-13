'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { cn } from '@/lib/utils'
import {
  EMOJI_HALOS,
  EMOJI_LAYOUTS,
  EMOJI_MAX_FILES,
  EMOJI_MOTIONS,
  LEGIBLE_SCORE,
  TG_THEMES,
  isBaseEmoji,
  packSlug,
  scoreLabel,
  type EmojiBuild,
  type EmojiHalo,
  type EmojiLayout,
  type EmojiMotion,
  type EmojiTile,
} from '@/lib/studio-emoji-shared'

type Bot = { id: number; name: string; username: string }
type Published = { name: string; link: string; total: number | null; added: number; usable: boolean }

const fetcher = (url: string) => fetch(url).then((r) => r.json())
const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground'
const label = 'flex flex-col gap-1.5 text-sm font-medium text-foreground'
const hint = 'text-xs leading-relaxed text-muted-foreground'

function Choice<T extends string>({ items, value, onChange, name }: { items: { id: T; label: string; hint: string }[]; value: T; onChange: (v: T) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="radio"
          aria-checked={value === item.id}
          title={item.hint}
          onClick={() => onChange(item.id)}
          className={cn(
            'rounded-lg border px-3 py-2 text-sm font-semibold',
            value === item.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-secondary',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

function Piece({ tile, size }: { tile: EmojiTile; size: number }) {
  return tile.videoPreview ? (
    <video src={tile.videoPreview} autoPlay loop muted playsInline width={size} height={size} className="shrink-0" aria-label={`Parça ${tile.index + 1}`} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={tile.staticPreview} width={size} height={size} alt={`Parça ${tile.index + 1}`} className="shrink-0" />
  )
}

/** Same pieces on Telegram's two default themes, inline in a message and large like the emoji panel. */
function ThemePreview({ tiles, theme, joined }: { tiles: EmojiTile[]; theme: keyof typeof TG_THEMES; joined: boolean }) {
  const t = TG_THEMES[theme]
  const weakest = Math.min(...tiles.map((x) => x.score[theme]))
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-xl border border-border p-4" style={{ background: t.bg }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold" style={{ color: t.text }}>{t.label}</span>
        <span
          className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', weakest >= LEGIBLE_SCORE ? 'bg-success/20 text-success' : 'bg-destructive/20 text-destructive')}
        >
          {scoreLabel(weakest)}
        </span>
      </div>
      <div className="w-fit max-w-full rounded-2xl px-3 py-2" style={{ background: t.bubble }}>
        <div className={cn('flex flex-wrap items-center', joined ? 'gap-0' : 'gap-1')}>
          {tiles.map((tile) => <Piece key={tile.index} tile={tile} size={24} />)}
        </div>
      </div>
      <div className={cn('flex flex-wrap', joined ? 'gap-0' : 'gap-2')}>
        {tiles.map((tile) => <Piece key={tile.index} tile={tile} size={56} />)}
      </div>
    </div>
  )
}

export function StudioEmoji() {
  const { data: botData } = useSWR<{ bots: Bot[] }>('/api/studio/emoji', fetcher)
  const bots = botData?.bots ?? []
  const [files, setFiles] = useState<File[]>([])
  const [layout, setLayout] = useState<EmojiLayout>('strip')
  const [count, setCount] = useState(0)
  const [halo, setHalo] = useState<EmojiHalo>('auto')
  const [motion, setMotion] = useState<EmojiMotion>('none')
  const [baseEmoji, setBaseEmoji] = useState('✨')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [build, setBuild] = useState<EmojiBuild | null>(null)
  const [emojis, setEmojis] = useState<string[]>([])

  const [botId, setBotId] = useState<number | null>(null)
  const [owner, setOwner] = useState('')
  const [target, setTarget] = useState<'new' | 'existing'>('new')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [existing, setExisting] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState<Published | null>(null)
  const [publishError, setPublishError] = useState('')

  const chosenBot = bots.find((b) => b.id === (botId ?? bots[0]?.id))

  async function make() {
    setBusy(true)
    setError('')
    setPublished(null)
    try {
      const form = new FormData()
      for (const f of layout === 'strip' ? files.slice(0, 1) : files) form.append('file', f)
      form.set('layout', layout)
      form.set('count', String(count))
      form.set('halo', halo)
      form.set('motion', motion)
      form.set('emoji', baseEmoji)
      const res = await fetch('/api/studio/emoji', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({ error: 'Sunucu cevap vermedi.' }))
      if (!res.ok) throw new Error(data.error || 'Üretilemedi.')
      setBuild(data as EmojiBuild)
      setEmojis((data as EmojiBuild).tiles.map((t) => t.emoji))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Üretilemedi.')
    } finally {
      setBusy(false)
    }
  }

  async function publish() {
    if (!build || !chosenBot) return
    setPublishing(true)
    setPublishError('')
    try {
      const res = await fetch('/api/studio/emoji', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          botId: chosenBot.id,
          owner,
          title,
          slug,
          existing: target === 'existing' ? existing : '',
          items: build.tiles.map((t, i) => ({ staticPath: t.staticPath, videoPath: t.videoPath, emoji: emojis[i] ?? t.emoji })),
        }),
      })
      const data = await res.json().catch(() => ({ error: 'Sunucu cevap vermedi.' }))
      if (!res.ok) throw new Error(data.error || 'Yüklenemedi.')
      setPublished(data as Published)
      if (target === 'new') {
        setTarget('existing')
        setExisting((data as Published).name)
      }
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : 'Yüklenemedi.')
    } finally {
      setPublishing(false)
    }
  }

  const badEmoji = emojis.some((e) => !isBaseEmoji(e))
  const joined = layout === 'strip'

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">Telegram premium emoji paketi</h2>
          <p className={hint}>
            Logo ya da yazı yan yana dizilen 100x100 parçalara bölünür; maskot ve ikonlar tek tek emoji olur. Her parça beyaz ve karanlık
            temada ölçülür. Kaybolan temaya ince bir halka eklenir. Renkler temaya göre boyanmaz, iki temada da aynı görünür. Saydam PNG ver; düz renkli arka plan kendiliğinden silinir.
          </p>
        </div>

        <label className={label}>
          Görsel{layout === 'single' ? `ler (en fazla ${EMOJI_MAX_FILES})` : ''}
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            multiple={layout === 'single'}
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className={field}
          />
          <span className={hint}>En iyi sonuç: saydam zeminli, yüksek çözünürlüklü PNG. Stüdyo'daki stickerın "HD indir (PNG)" dosyası da olur.</span>
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">Düzen</span>
          <Choice items={EMOJI_LAYOUTS} value={layout} onChange={setLayout} name="Düzen" />
          <span className={hint}>{EMOJI_LAYOUTS.find((l) => l.id === layout)?.hint}</span>
        </div>

        {layout === 'strip' ? (
          <label className={cn(label, 'max-w-xs')}>
            Parça sayısı
            <input type="number" min={0} max={40} value={count} onChange={(e) => setCount(Number(e.target.value))} className={field} />
            <span className={hint}>0 = görselin en-boy oranına göre otomatik. "Makrobet" gibi bir yazı için 3-5 parça okunaklı olur.</span>
          </label>
        ) : null}

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">İki temada görünürlük</span>
          <Choice items={EMOJI_HALOS} value={halo} onChange={setHalo} name="Halka" />
          <span className={hint}>{EMOJI_HALOS.find((h) => h.id === halo)?.hint}</span>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">Hareket</span>
          <Choice items={EMOJI_MOTIONS} value={motion} onChange={setMotion} name="Hareket" />
          <span className={hint}>
            {EMOJI_MOTIONS.find((m) => m.id === motion)?.hint}
            {motion !== 'none' ? ' Hareketli emoji: WEBM, 100x100, 2 sn döngü, parça başına en fazla 64 KB. Bütün parçalar aynı anda oynar.' : ''}
          </span>
        </div>

        <label className={cn(label, 'max-w-xs')}>
          Varsayılan emoji
          <input value={baseEmoji} onChange={(e) => setBaseEmoji(e.target.value)} className={field} />
          <span className={hint}>Premium olmayanlar bu emojiyi görür. Üretimden sonra parça parça değiştirebilirsin.</span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={make}
            disabled={busy || !files.length}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy ? 'Hazırlanıyor...' : 'Emojileri hazırla'}
          </button>
          <span className={hint}>Ücretsiz: model kullanılmaz, görsel sunucuda kesilir.</span>
        </div>
        {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
      </section>

      {build ? (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground">Önizleme ({build.tiles.length} parça)</h3>
            <p className={hint}>
              Görselin kendisi: beyaz temada %{Math.round(build.before.light * 100)}, karanlık temada %{Math.round(build.before.dark * 100)} kenar görünürlüğü.
              {build.notes.length ? ` ${build.notes.join(' ')}` : ''}
            </p>
          </div>
          <div className="flex flex-col gap-3 md:flex-row">
            <ThemePreview tiles={build.tiles} theme="light" joined={joined} />
            <ThemePreview tiles={build.tiles} theme="dark" joined={joined} />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-foreground">Her parçanın emojisi</span>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
              {build.tiles.map((tile, i) => (
                <div key={tile.index} className="flex items-center gap-2 rounded-lg border border-border p-2">
                  <Piece tile={tile} size={36} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <input
                      aria-label={`Parça ${i + 1} emojisi`}
                      value={emojis[i] ?? ''}
                      onChange={(e) => setEmojis((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
                      className={cn('w-14 rounded border bg-background px-1 py-0.5 text-center text-sm', isBaseEmoji(emojis[i] ?? '') ? 'border-border' : 'border-destructive')}
                    />
                    <span className="text-xs text-muted-foreground">{tile.videoKb ?? tile.staticKb} KB</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {build ? (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-foreground">Telegram'a yükle</h3>
            <p className={hint}>
              Paket seçtiğin botla açılır ve verdiğin Telegram hesabına ait olur. O hesap bota önce bir kez /start yazmalı. Paketi sonra Telegram'da
              @Stickers botuyla da düzenleyebilirsin. Bir pakete en fazla 200 emoji girer. Yüklenen paket Telegram → Premium emoji listesine de eklenir; postlarda kullanılır.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className={label}>
              Bot
              <select value={chosenBot?.id ?? ''} onChange={(e) => setBotId(Number(e.target.value))} className={field}>
                {bots.map((b) => (
                  <option key={b.id} value={b.id}>@{b.username} · {b.name}</option>
                ))}
              </select>
              <span className={hint}>Paket adı sonuna kendiliğinden _by_{chosenBot?.username ?? 'bot'} eklenir. Pakete sonradan sadece aynı bot ekleyebilir.</span>
            </label>
            <label className={label}>
              Paket sahibi
              <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="@kullanici ya da 123456789" className={field} />
              <span className={hint}>Sitede bağlı Telegram hesabının @adı ya da sayı ID.</span>
            </label>
          </div>
          <Choice
            name="Hedef"
            items={[
              { id: 'new' as const, label: 'Yeni paket aç', hint: '' },
              { id: 'existing' as const, label: 'Var olan pakete ekle', hint: '' },
            ]}
            value={target}
            onChange={setTarget}
          />
          {target === 'new' ? (
            <div className="grid gap-4 md:grid-cols-2">
              <label className={label}>
                Paket başlığı
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Hemen Katıl: @Makrobet" className={field} />
              </label>
              <label className={label}>
                Kısa ad (link)
                <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={packSlug(title) || 'makrobet'} className={field} />
                <span className={hint}>
                  t.me/addemoji/{packSlug(slug || title) || 'ad'}_by_{chosenBot?.username ?? 'bot'}
                </span>
              </label>
            </div>
          ) : (
            <label className={label}>
              Paket linki ya da adı
              <input value={existing} onChange={(e) => setExisting(e.target.value)} placeholder={`t.me/addemoji/ad_by_${chosenBot?.username ?? 'bot'}`} className={field} />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={publish}
              disabled={publishing || !chosenBot || !owner.trim() || badEmoji || (target === 'new' ? !title.trim() : !existing.trim())}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {publishing ? 'Yükleniyor...' : target === 'new' ? 'Paketi oluştur' : 'Pakete ekle'}
            </button>
            {badEmoji ? <span className="text-sm text-destructive">Kırmızı kutulara geçerli bir emoji yaz.</span> : null}
          </div>
          {publishError ? <p role="alert" className="text-sm font-medium text-destructive">{publishError}</p> : null}
          {published ? (
            <p className="text-sm text-foreground">
              {published.added} emoji yüklendi{published.total ? `, pakette toplam ${published.total}` : ''}.{' '}
              <a href={published.link} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">{published.link}</a>
              {published.usable ? ' · Postlarda kullanılmak üzere premium emoji listesine eklendi.' : ''}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
