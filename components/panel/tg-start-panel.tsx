'use client'

import { useState } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import type { MirrorBot } from '@/lib/telegram-mirror'
import type { HubConfig, StartMessage } from '@/lib/tg-hub-shared'
import { DM_CAPTION_MAX } from '@/lib/tg-hub-shared'
import { EMPTY_START, START_TEXT_MAX } from '@/lib/tg-start-shared'
import { saveHubSettings } from '@/app/panel/tg-hub-actions'
import { Card, Toggle, btn, btnGhost, useAction } from '@/components/panel/tg-hub-ui'
import { ButtonRows } from '@/components/panel/tg-button-rows'
import { uploadPostMedia } from '@/components/panel/tg-post-fields'

function roleOf(hub: HubConfig, botId: number) {
  const roles: string[] = []
  if (hub.supportBotId === botId) roles.push('Destek')
  if (hub.guardBotId === botId) roles.push('Bekçi')
  return roles.join(' · ')
}

function BotStart({ bot, role, value, onChange }: { bot: MirrorBot; role: string; value: StartMessage; onChange: (next: StartMessage) => void }) {
  const [uploading, setUploading] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const set = (patch: Partial<StartMessage>) => onChange({ ...value, ...patch })
  const max = value.photoPath ? DM_CAPTION_MAX : START_TEXT_MAX

  async function pick(file: File | undefined) {
    if (!file) return
    setProblem(null)
    setUploading(true)
    try {
      const media = await uploadPostMedia(file)
      if (media.kind !== 'photo') throw new Error('Sadece görsel yüklenebilir: JPG, PNG ya da WEBP.')
      set({ photoPath: media.path })
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Görsel yüklenemedi.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-foreground">{bot.name || bot.username}</span>
        <span className="truncate text-xs text-muted-foreground">
          @{bot.username}
          {role ? ` · ${role}` : ''}
        </span>
      </div>
      <Toggle label="Üye /start yazınca bu mesajı gönder" checked={value.enabled} onChange={(v) => set({ enabled: v })} />
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Mesaj
        <textarea
          className="min-h-24 rounded-lg border border-border bg-background p-3 text-sm leading-relaxed text-foreground"
          placeholder="Örnek: Alkanka'ya hoş geldin! Aşağıdaki butonlardan siteye, kanala ve sponsorlara geçebilirsin."
          value={value.text}
          onChange={(e) => set({ text: e.target.value })}
        />
        <span className={value.text.length > max ? 'text-destructive' : ''}>
          {value.text.length} / {max}
          {value.photoPath ? ' (görselli mesajda Telegram sınırı)' : ''}
        </span>
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-muted-foreground">Görsel (isteğe bağlı)</span>
        {value.photoPath ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
            <span className="min-w-0 truncate text-sm text-foreground">{value.photoPath.split('/').pop()}</span>
            <button type="button" className="inline-flex shrink-0 items-center gap-1 text-xs text-destructive" onClick={() => set({ photoPath: null })}>
              <Trash2 className="size-4" aria-hidden="true" />
              Kaldır
            </button>
          </div>
        ) : (
          <label className={`${btnGhost} inline-flex w-fit cursor-pointer items-center gap-2`}>
            {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
            {uploading ? 'Yükleniyor…' : 'Görsel yükle'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
        {problem && <p className="text-xs text-destructive">{problem}</p>}
      </div>
      <ButtonRows
        name={`start-buttons-${bot.id}`}
        legend="Yönlendirme butonları (site, kanal, sponsor linki)"
        initial={value.buttons}
        onChange={(buttons) => set({ buttons })}
      />
    </div>
  )
}

/** Each bot's reply to a bare /start: text, an optional photo and link buttons. */
export function StartMessagesCard({ hub, bots }: { hub: HubConfig; bots: MirrorBot[] }) {
  const [starts, setStarts] = useState<Record<string, StartMessage>>(hub.starts ?? {})
  const a = useAction()
  return (
    <Card
      title="Botların /start mesajı"
      hint="Üye bir bota /start yazınca (ya da botu ilk açınca) gidecek mesaj. Her bot için ayrı yazı, görsel ve yönlendirme butonu ekleyebilirsin. Destek botunda bu mesajdan sonra sorun menüsü gelir; mesaj açıksa üstteki düz karşılama yazısı tekrar gönderilmez."
    >
      {bots.length ? (
        <div className="flex flex-col gap-3">
          {bots.map((bot) => (
            <BotStart
              key={bot.id}
              bot={bot}
              role={roleOf(hub, bot.id)}
              value={starts[String(bot.id)] ?? EMPTY_START}
              onChange={(next) => setStarts((s) => ({ ...s, [String(bot.id)]: next }))}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Henüz bağlı bot yok.</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="button" className={btn} disabled={a.pending || !bots.length} onClick={() => a.run(() => saveHubSettings({ ...hub, starts }))}>
          /start mesajlarını kaydet
        </button>
        {a.note}
      </div>
    </Card>
  )
}
