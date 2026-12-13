import 'server-only'
import { generateImage, generateText } from 'ai'
import { deleteContent, getContent, setContent } from '@/lib/content'
import { decryptSecret, encryptSecret } from '@/lib/totp'
import {
  ENGINE_PROVIDERS,
  imageEngineOf,
  nearestAspect,
  videoEngineOf,
  type EngineProvider,
  type ImageSettings,
  type VideoSettings,
} from '@/lib/studio-engines'

const KEYS = 'studio:provider-keys'

type StoredKeys = Partial<Record<EngineProvider, string>>

/** The gateway's name for a provider, where it differs from ours. */
const GATEWAY_SLUG: Partial<Record<EngineProvider, string>> = { google: 'vertex' }

async function storedKeys(): Promise<StoredKeys> {
  return (await getContent<StoredKeys>(KEYS).catch(() => null)) ?? {}
}

/** Which providers have their own key; the keys themselves never leave the server. */
export async function providerKeyState(): Promise<Record<EngineProvider, boolean>> {
  const stored = await storedKeys()
  return Object.fromEntries(ENGINE_PROVIDERS.map((p) => [p, Boolean(stored[p])])) as Record<EngineProvider, boolean>
}

export async function saveProviderKey(provider: EngineProvider, key: string | null) {
  const stored = await storedKeys()
  if (key) stored[provider] = encryptSecret(key)
  else delete stored[provider]
  if (Object.keys(stored).length) await setContent(KEYS, stored)
  else await deleteContent(KEYS)
}

/**
 * The call goes through AI Gateway either way. With the provider's own key saved, the gateway bills
 * that account (BYOK) instead of the gateway credit.
 */
async function gatewayFor(provider: EngineProvider): Promise<{ [name: string]: { byok: { [slug: string]: { apiKey: string }[] } } }> {
  const sealed = (await storedKeys())[provider]
  if (!sealed) return {}
  let apiKey: string | null = null
  try {
    apiKey = decryptSecret(sealed)
  } catch (error) {
    console.error('[studio] sağlayıcı anahtarı çözülemedi', provider, error)
  }
  if (!apiKey) return {}
  return { gateway: { byok: { [GATEWAY_SLUG[provider] ?? provider]: [{ apiKey }] } } }
}

const RECRAFT_SIZES: Record<string, `${number}x${number}`> = {
  '1:1': '2048x2048',
  '16:9': '2688x1536',
  '9:16': '1536x2688',
  '3:2': '2560x1664',
  '2:3': '1664x2560',
  '4:3': '2304x1792',
  '3:4': '1792x2304',
  '2:1': '3072x1536',
  '1:2': '1536x3072',
}

/** The chosen image model draws the picture. `images` are the references, the revised picture first. */
export async function drawWithEngine(settings: ImageSettings, text: string, images: Buffer[], wantedAspect: string) {
  const engine = imageEngineOf(settings.engine)
  if (!engine) throw new Error('Seçilen görsel modeli bulunamadı.')
  const aspectRatio = nearestAspect(engine.aspects, wantedAspect)
  const gateway = await gatewayFor(engine.provider)
  const refs = images.slice(0, engine.maxRefs)

  if (engine.call === 'gemini') {
    const result = await generateText({
      model: engine.id,
      providerOptions: {
        ...gateway,
        google: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio, imageSize: settings.size } },
      },
      messages: [
        {
          role: 'user',
          content: [
            ...refs.map((data) => ({ type: 'file' as const, data, mediaType: 'image/png' })),
            { type: 'text' as const, text: `${text}\nOutput aspect ratio ${aspectRatio}.` },
          ],
        },
      ],
    })
    const file = result.files.find((f) => f.mediaType?.startsWith('image/'))
    if (!file) throw new Error('Görsel üretilemedi, lütfen tekrar deneyin.')
    return Buffer.from(file.uint8Array)
  }

  const providerOptions: Record<string, Record<string, unknown>> = { ...gateway }
  let size: `${number}x${number}` | undefined
  if (engine.provider === 'openai') {
    const [w, h] = aspectRatio === '3:2' ? [1536, 1024] : aspectRatio === '2:3' ? [1024, 1536] : settings.size === 'hd' ? [1536, 1536] : [1024, 1024]
    size = `${w}x${h}`
    providerOptions.openai = {
      quality: settings.quality ?? 'high',
      ...(settings.transparent ? { background: 'transparent', outputFormat: 'png' } : {}),
    }
  } else if (engine.provider === 'bfl') {
    const long = Number(settings.size)
    if (Number.isFinite(long) && long > 0) providerOptions.bfl = { megapixels: Math.round(((long * long) / 1_000_000) * 10) / 10 }
  } else if (engine.provider === 'bytedance') {
    providerOptions.bytedance = { size: settings.size }
  } else if (engine.provider === 'recraft') {
    // Recraft ignores a ratio and only takes its own fixed sizes, measured against the live model.
    // Flash V2 rejects the 2K sizes; 1024 is the size it was measured to accept.
    size = engine.id === 'recraft/recraft-v4.1-flash-v2' ? '1024x1024' : (RECRAFT_SIZES[aspectRatio] ?? '2048x2048')
    if (settings.style) providerOptions.recraft = { style: settings.style }
  } else if (engine.provider === 'xai') {
    providerOptions.xai = { resolution: settings.size === '2K' ? '2k' : '1k', ...(settings.quality ? { quality: settings.quality } : {}) }
  }

  const { image } = await generateImage({
    model: engine.id,
    prompt: refs.length ? { text, images: refs.map((r) => new Uint8Array(r)) } : text,
    ...(size ? { size } : { aspectRatio: aspectRatio as `${number}:${number}` }),
    ...(settings.seed != null ? { seed: settings.seed } : {}),
    providerOptions: providerOptions as never,
  })
  return Buffer.from(image.uint8Array)
}

const LONG_SIDE: Record<string, [number, number]> = {
  '480p': [854, 480],
  '720p': [1280, 720],
  '768p': [1366, 768],
  '1080p': [1920, 1080],
  '2k': [2560, 1440],
  '4k': [3840, 2160],
}

/** The model, size and extra settings for one clip with the chosen video model. */
export async function videoCallFor(settings: VideoSettings, format: string) {
  const engine = videoEngineOf(settings.engine)
  if (!engine) throw new Error('Seçilen video modeli bulunamadı.')
  const aspect = nearestAspect(engine.aspects, format)
  const [long, short] = LONG_SIDE[settings.resolution] ?? LONG_SIDE['1080p']
  const [w, h] = aspect === '9:16' ? [short, long] : aspect === '1:1' ? [short, short] : [long, short]
  const providerOptions: Record<string, Record<string, unknown>> = { ...(await gatewayFor(engine.provider)) }
  const own: Record<string, unknown> = {}
  if (settings.mode) own.mode = settings.mode
  if (settings.negativePrompt) own.negativePrompt = settings.negativePrompt
  if (Object.keys(own).length) providerOptions[engine.provider] = own
  return {
    model: engine.id,
    resolution: `${w}x${h}` as `${number}x${number}`,
    aspectRatio: aspect as `${number}:${number}`,
    duration: settings.duration,
    seed: settings.seed,
    providerOptions: providerOptions as never,
    hd: h >= 1080 || w >= 1080,
    audio: engine.audio,
  }
}
