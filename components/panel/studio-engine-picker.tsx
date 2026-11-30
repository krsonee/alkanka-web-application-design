'use client'

import { useEffect, useState, useTransition } from 'react'
import { KeyRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENGINE_PROVIDERS,
  IMAGE_ENGINES,
  PROVIDER_LABELS,
  VIDEO_ENGINES,
  imageSettingsCost,
  videoSettingsCost,
  type EngineProvider,
  type ImageSettings,
  type VideoSettings,
} from '@/lib/studio-engines'
import { providerKeysAction, saveProviderKeyAction } from '@/app/panel/studio-actions'

const usd = (n: number) => `$${n.toFixed(n < 0.1 ? 3 : 2)}`
const field = 'w-full rounded-lg border border-border bg-background px-2.5 py-2 text-sm text-foreground'
const small = 'text-xs font-semibold text-muted-foreground'

function Pills<T extends string | number>({
  options,
  value,
  onPick,
  label,
}: {
  options: { id: T; label: string }[]
  value: T | undefined
  onPick: (id: T) => void
  label: string
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className={small}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o.id)}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onPick(o.id)}
            className={cn(
              'rounded-lg border px-2.5 py-1.5 text-xs font-semibold',
              value === o.id ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function SeedField({ value, onChange }: { value: number | undefined; onChange: (n: number | undefined) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={small}>Seed (aynı sonucu tekrar almak için, boş = rastgele)</span>
      <input
        inputMode="numeric"
        className={field}
        value={value ?? ''}
        onChange={(e) => {
          const n = Number.parseInt(e.target.value.replace(/\D/g, ''), 10)
          onChange(Number.isFinite(n) ? n : undefined)
        }}
      />
    </label>
  )
}

export function ImageEnginePicker({ value, onChange }: { value: ImageSettings | null; onChange: (v: ImageSettings | null) => void }) {
  const engine = IMAGE_ENGINES.find((e) => e.id === value?.engine) ?? null
  const pick = (id: string) => {
    const e = IMAGE_ENGINES.find((x) => x.id === id)
    if (!e) return onChange(null)
    onChange({ engine: e.id, size: e.sizes[0].id, quality: e.qualities?.[0]?.id, style: e.styles?.[0]?.id })
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-foreground">Görsel modeli</span>
        <select className={field} value={value?.engine ?? ''} onChange={(e) => pick(e.target.value)}>
          <option value="">Varsayılan (Gemini, yukarıdaki kalite seçimi)</option>
          {IMAGE_ENGINES.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label} · {PROVIDER_LABELS[e.provider]}
            </option>
          ))}
        </select>
      </label>
      {engine && value ? (
        <>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {engine.bestFor} Oranlar: {engine.aspects.join(', ')}. Kaynak görsel: en fazla {engine.maxRefs}.
          </p>
          <Pills label="Boyut / çözünürlük" options={engine.sizes} value={value.size} onPick={(size) => onChange({ ...value, size })} />
          {engine.qualities ? (
            <Pills label="Kalite" options={engine.qualities} value={value.quality} onPick={(quality) => onChange({ ...value, quality })} />
          ) : null}
          {engine.styles ? (
            <Pills label="Stil" options={engine.styles} value={value.style} onPick={(style) => onChange({ ...value, style })} />
          ) : null}
          {engine.transparent ? (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={!!value.transparent} onChange={(e) => onChange({ ...value, transparent: e.target.checked })} />
              Saydam zemin (modelin kendi saydamlığı)
            </label>
          ) : null}
          {engine.seed ? <SeedField value={value.seed} onChange={(seed) => onChange({ ...value, seed })} /> : null}
          <p className="text-xs font-semibold text-foreground">Görsel başı ~{usd(imageSettingsCost(value))}</p>
        </>
      ) : null}
    </div>
  )
}

export function VideoEnginePicker({
  value,
  onChange,
  audio,
}: {
  value: VideoSettings | null
  onChange: (v: VideoSettings | null) => void
  audio: boolean
}) {
  const engine = VIDEO_ENGINES.find((e) => e.id === value?.engine) ?? null
  const pick = (id: string) => {
    const e = VIDEO_ENGINES.find((x) => x.id === id)
    if (!e) return onChange(null)
    onChange({ engine: e.id, resolution: e.resolutions[0].id, duration: e.durations[0], mode: e.modes?.[0]?.id })
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-bold text-foreground">Video modeli</span>
        <select className={field} value={value?.engine ?? ''} onChange={(e) => pick(e.target.value)}>
          <option value="">Varsayılan (Veo Lite, aşağıdaki süre/kalite)</option>
          {VIDEO_ENGINES.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label} · {PROVIDER_LABELS[e.provider]}
            </option>
          ))}
        </select>
      </label>
      {engine && value ? (
        <>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {engine.bestFor} Oranlar: {engine.aspects.join(', ')}.{engine.audio ? ' Ses üretebilir.' : ' Sessiz üretir.'}
          </p>
          <Pills label="Çözünürlük" options={engine.resolutions} value={value.resolution} onPick={(resolution) => onChange({ ...value, resolution })} />
          <Pills
            label="Süre"
            options={engine.durations.map((d) => ({ id: d, label: `${d} sn` }))}
            value={value.duration}
            onPick={(duration) => onChange({ ...value, duration })}
          />
          {engine.modes ? <Pills label="Mod" options={engine.modes} value={value.mode} onPick={(mode) => onChange({ ...value, mode })} /> : null}
          {engine.negativePrompt ? (
            <label className="flex flex-col gap-1.5">
              <span className={small}>Negatif istem (videoda olmasın istenenler)</span>
              <input className={field} value={value.negativePrompt ?? ''} onChange={(e) => onChange({ ...value, negativePrompt: e.target.value })} />
            </label>
          ) : null}
          {engine.seed ? <SeedField value={value.seed} onChange={(seed) => onChange({ ...value, seed })} /> : null}
          <p className="text-xs font-semibold text-foreground">Bu ayarla ~{usd(videoSettingsCost(value, audio && engine.audio))}</p>
        </>
      ) : null}
    </div>
  )
}

/** Owner only: the provider's own API key; without one the call goes through the AI Gateway account. */
export function ProviderKeys() {
  const [state, setState] = useState<Record<EngineProvider, boolean> | null>(null)
  const [drafts, setDrafts] = useState<Partial<Record<EngineProvider, string>>>({})
  const [note, setNote] = useState('')
  const [pending, start] = useTransition()
  const [hidden, setHidden] = useState(false)

  // Staff accounts are refused by the server; the box then stays out of their form entirely.
  useEffect(() => {
    providerKeysAction().then((r) => (r.ok ? setState(r.keys) : setHidden(true)))
  }, [])

  const save = (provider: EngineProvider, key: string | null) =>
    start(async () => {
      const r = await saveProviderKeyAction(provider, key)
      setNote(r.message)
      if (r.ok) {
        setState(r.keys)
        setDrafts((d) => ({ ...d, [provider]: '' }))
      }
    })

  if (hidden || !state) return null
  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-foreground">
        <KeyRound className="size-4" aria-hidden />
        Sağlayıcı API anahtarları (sadece ana yönetici)
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Boş bırakılan sağlayıcı Vercel AI Gateway hesabından ödenir. Anahtar girilirse istek o sağlayıcının kendi hesabından geçer. Anahtar şifreli saklanır ve bir daha gösterilmez.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {ENGINE_PROVIDERS.map((p) => (
          <li key={p} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-2">
            <span className="text-sm text-foreground">
              {PROVIDER_LABELS[p]}
              <span className={cn('ml-1 text-xs', state?.[p] ? 'text-success' : 'text-muted-foreground')}>{state?.[p] ? 'kendi anahtarı' : 'Gateway'}</span>
            </span>
            <input
              type="password"
              autoComplete="off"
              aria-label={`${PROVIDER_LABELS[p]} API anahtarı`}
              className={field}
              value={drafts[p] ?? ''}
              onChange={(e) => setDrafts((d) => ({ ...d, [p]: e.target.value }))}
            />
            <div className="flex gap-1">
              <button
                type="button"
                disabled={pending || !drafts[p]?.trim()}
                onClick={() => save(p, drafts[p]!.trim())}
                className="rounded-lg bg-primary px-2.5 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
              >
                Kaydet
              </button>
              {state?.[p] ? (
                <button type="button" disabled={pending} onClick={() => save(p, null)} className="rounded-lg border border-border px-2.5 py-2 text-xs text-muted-foreground">
                  Kaldır
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-2 text-xs text-muted-foreground" role="status">{note}</p> : null}
    </details>
  )
}
