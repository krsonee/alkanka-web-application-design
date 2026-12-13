/**
 * The image and video models Studio can use, each with the settings that model offers.
 * Prices are the AI Gateway list prices (30 Nov 2026) and are what the monthly cap holds back.
 * Shared by the panel form and the server: nothing here may import server code.
 */

export type ImageEngineId =
  | 'google/gemini-nano-banana-3'
  | 'google/gemini-nano-banana-2.1'
  | 'google/gemini-3.1-flash-image'
  | 'google/gemini-3-pro-image'
  | 'openai/gpt-image-2'
  | 'bfl/flux-3-image'
  | 'bfl/flux-kontext-max'
  | 'bytedance/seedream-5.5'
  | 'recraft/recraft-v4.1-pro'
  | 'spacexai/grok-imagine-image-2.0'
  | 'openai/gpt-image-2.6-flare'
  | 'openai/gpt-image-2.6-sunburst'
  | 'bfl/flux-3.1-image'
  | 'bfl/flux-3-image-klein'
  | 'microsoft/mai-image-2.7'
  | 'microsoft/mai-image-2.7-flash'
  | 'minimax/minimax-h3-image'
  | 'recraft/recraft-v4.1-flash-v2'

export type VideoEngineId =
  | 'google/veo-3.1-lite-generate-001'
  | 'google/veo-3.1-fast-generate-001'
  | 'google/veo-3.1-generate-001'
  | 'klingai/kling-v3.0-i2v'
  | 'klingai/kling-v2.6-i2v'
  | 'minimax/minimax-h3'
  | 'alibaba/wan-v3.0-video'
  | 'spacexai/grok-imagine-video-1.5'
  | 'spacexai/grok-imagine-video-1.5-lite'
  | 'bfl/flux-3.1-video'
  | 'alibaba/happywan'
  | 'alibaba/happywan-prime'

/** Who the provider is to the gateway, for the provider's own API key. */
export type EngineProvider = 'google' | 'openai' | 'bfl' | 'bytedance' | 'recraft' | 'xai' | 'klingai' | 'minimax' | 'alibaba' | 'microsoft'

export const PROVIDER_LABELS: Record<EngineProvider, string> = {
  google: 'Google',
  openai: 'OpenAI',
  bfl: 'Black Forest Labs',
  bytedance: 'ByteDance',
  recraft: 'Recraft',
  xai: 'xAI',
  klingai: 'Kling AI',
  minimax: 'MiniMax',
  alibaba: 'Alibaba',
  microsoft: 'Microsoft',
}

export type Choice<T extends string = string> = { id: T; label: string }

export type ImageEngine = {
  id: ImageEngineId
  label: string
  provider: EngineProvider
  /** What the model is chosen for, in a line. */
  bestFor: string
  /** `gemini` models answer through a chat call with image output; the rest are plain image models. */
  call: 'gemini' | 'image'
  aspects: string[]
  /** Output size classes; the first is the default. */
  sizes: Choice[]
  /** Model-specific quality steps, when the model has them. */
  qualities?: Choice[]
  /** Model-specific styles, when the model has them. */
  styles?: Choice[]
  /** How many reference pictures the model reads. 0 means it does not take any. */
  maxRefs: number
  seed: boolean
  /** A transparent background straight from the model. */
  transparent?: boolean
  cost: (size: string, quality?: string, style?: string) => number
}

export type VideoEngine = {
  id: VideoEngineId
  label: string
  provider: EngineProvider
  bestFor: string
  aspects: string[]
  resolutions: Choice[]
  durations: number[]
  audio: boolean
  /** Kling's standard / professional render. */
  modes?: Choice[]
  seed: boolean
  negativePrompt?: boolean
  costPerSecond: (resolution: string, audio: boolean, mode?: string) => number
}

const ALL_ASPECTS = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '4:5', '5:4', '21:9']

const KILO = [
  { id: '1K', label: '1K' },
  { id: '2K', label: '2K' },
  { id: '4K', label: '4K' },
]

const table = (prices: Record<string, number>, fallback: number) => (key: string) => prices[key] ?? fallback

export const IMAGE_ENGINES: ImageEngine[] = [
  {
    id: 'google/gemini-nano-banana-3',
    label: 'Nano Banana 3 (Gemini)',
    provider: 'google',
    bestFor: 'Google\'ın en yeni görsel modeli; sticker, maskot ve düzenlemede en iyi tutarlılık, 4K\'ya kadar',
    call: 'gemini',
    aspects: ALL_ASPECTS,
    sizes: [{ id: '1K', label: '1K' }, ...KILO.slice(1)],
    maxRefs: 14,
    seed: false,
    cost: table({ '1K': 0.0336, '2K': 0.0504, '4K': 0.1134 }, 0.0504),
  },
  {
    id: 'google/gemini-nano-banana-2.1',
    label: 'Nano Banana 2.1 (Gemini)',
    provider: 'google',
    bestFor: 'Nano Banana 2\'nin yenisi; hızlı, ucuz, referanstan karakteri korur',
    call: 'gemini',
    aspects: ALL_ASPECTS,
    sizes: [{ id: '1K', label: '1K' }, ...KILO.slice(1)],
    maxRefs: 14,
    seed: false,
    cost: table({ '1K': 0.0336, '2K': 0.0504, '4K': 0.1134 }, 0.0504),
  },
  {
    id: 'google/gemini-3.1-flash-image',
    label: 'Nano Banana 2 (Gemini 3.1 Flash Image)',
    provider: 'google',
    bestFor: 'Hızlı ve ucuz; günlük banner ve sticker, karakteri referanstan tutarlı korur',
    call: 'gemini',
    aspects: ALL_ASPECTS,
    sizes: [{ id: '1K', label: '1K' }, ...KILO.slice(1)],
    maxRefs: 14,
    seed: false,
    cost: table({ '1K': 0.067, '2K': 0.101, '4K': 0.151 }, 0.101),
  },
  {
    id: 'google/gemini-3-pro-image',
    label: 'Nano Banana Pro (Gemini 3 Pro Image)',
    provider: 'google',
    bestFor: 'Stüdyo kalitesi; maskot tutarlılığı, düzgün Türkçe yazı ve çok referanslı sahneler',
    call: 'gemini',
    aspects: ALL_ASPECTS,
    sizes: KILO.slice(1),
    maxRefs: 14,
    seed: false,
    cost: table({ '1K': 0.1344, '2K': 0.1344, '4K': 0.24 }, 0.1344),
  },
  {
    id: 'openai/gpt-image-2',
    label: 'GPT Image 2',
    provider: 'openai',
    bestFor: 'Talimatı en harfiyen izleyen model; yoğun yazılı afiş, düzen, sticker',
    call: 'image',
    aspects: ['1:1', '3:2', '2:3'],
    sizes: [
      { id: 'auto', label: 'Otomatik' },
      { id: 'hd', label: 'Büyük (1536 px)' },
    ],
    qualities: [
      { id: 'high', label: 'Yüksek' },
      { id: 'medium', label: 'Orta' },
      { id: 'low', label: 'Taslak' },
    ],
    maxRefs: 16,
    seed: false,
    // gpt-image-2 rejects background: 'transparent' (400); stickers are cut from the green by our own pass.
    cost: (_size, quality) => (quality === 'low' ? 0.02 : quality === 'medium' ? 0.07 : 0.21),
  },
  {
    id: 'bfl/flux-3-image',
    label: 'FLUX 3 Image',
    provider: 'bfl',
    bestFor: 'Fotoğraf gerçekçiliği ve 4K; 10 referansla düzenleme, sahne/ışık kalitesi',
    call: 'image',
    aspects: ALL_ASPECTS,
    sizes: [
      { id: '1024', label: '1 MP' },
      { id: '1536', label: '2,4 MP' },
      { id: '2048', label: '4 MP' },
      { id: '4096', label: '4K (16 MP)' },
    ],
    maxRefs: 10,
    seed: true,
    cost: table({ '768': 0.041, '1024': 0.048, '1536': 0.07, '2048': 0.1, '4096': 0.607 }, 0.048),
  },
  {
    id: 'bfl/flux-kontext-max',
    label: 'FLUX.1 Kontext Max',
    provider: 'bfl',
    bestFor: 'Var olan görseli komutla düzenleme; maskotu sahneden sahneye aynı tutma',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'],
    sizes: [{ id: 'default', label: '1 MP' }],
    maxRefs: 1,
    seed: true,
    cost: () => 0.08,
  },
  {
    id: 'bytedance/seedream-5.5',
    label: 'Seedream 5.5',
    provider: 'bytedance',
    bestFor: 'Ucuz 4K; özne tutarlılığı, net yazı ve pazarlama görselleri',
    call: 'image',
    aspects: ALL_ASPECTS,
    sizes: [
      { id: '2K', label: '2K' },
      { id: '4K', label: '4K' },
    ],
    maxRefs: 14,
    seed: true,
    cost: (size) => (size === '4K' ? 0.035 : 0.02),
  },
  {
    id: 'recraft/recraft-v4.1-pro',
    label: 'Recraft V4.1 Pro',
    provider: 'recraft',
    bestFor: 'Logo, ikon, vektör illüstrasyon ve marka tasarımı',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '2:1', '1:2'],
    sizes: [{ id: 'default', label: 'En yüksek' }],
    styles: [
      { id: 'any', label: 'Serbest' },
      { id: 'realistic_image', label: 'Gerçekçi' },
      { id: 'digital_illustration', label: 'Dijital illüstrasyon' },
      { id: 'vector_illustration', label: 'Vektör' },
      { id: 'icon', label: 'İkon' },
    ],
    maxRefs: 0,
    seed: false,
    cost: (_size, _quality, style) => (style === 'vector_illustration' || style === 'icon' ? 0.3 : 0.21),
  },
  {
    id: 'spacexai/grok-imagine-image-2.0',
    label: 'Grok Imagine Image 2.0',
    provider: 'xai',
    bestFor: 'Canlı renkli, cesur sosyal medya görselleri; hızlı 2K',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    sizes: [
      { id: '1K', label: '1K' },
      { id: '2K', label: '2K' },
    ],
    qualities: [
      { id: 'auto', label: 'Otomatik' },
      { id: 'medium', label: 'Orta' },
      { id: 'low', label: 'Taslak' },
    ],
    maxRefs: 1,
    seed: false,
    cost: (size, quality) => (quality === 'low' ? 0.04 : size === '2K' ? 0.08 : 0.06),
  },
  {
    id: 'openai/gpt-image-2.6-sunburst',
    label: 'GPT Image 2.6 Sunburst',
    provider: 'openai',
    bestFor: 'En yeni OpenAI; hassas düzenleme ve revize, sticker serisinde karakteri aynı tutma',
    call: 'image',
    aspects: ['1:1', '3:2', '2:3'],
    sizes: [
      { id: 'auto', label: 'Otomatik' },
      { id: 'hd', label: 'Büyük (1536 px)' },
    ],
    qualities: [
      { id: 'high', label: 'Yüksek' },
      { id: 'medium', label: 'Orta' },
      { id: 'low', label: 'Taslak' },
    ],
    maxRefs: 16,
    seed: false,
    // Token-priced; held at the GPT Image 2 figures so the monthly cap never runs short.
    cost: (_size, quality) => (quality === 'low' ? 0.02 : quality === 'medium' ? 0.07 : 0.21),
  },
  {
    id: 'openai/gpt-image-2.6-flare',
    label: 'GPT Image 2.6 Flare',
    provider: 'openai',
    bestFor: 'Hızlı OpenAI; çok sayıda sticker ve emoji, yazıyı doğru basar',
    call: 'image',
    aspects: ['1:1', '3:2', '2:3'],
    sizes: [
      { id: 'auto', label: 'Otomatik' },
      { id: 'hd', label: 'Büyük (1536 px)' },
    ],
    qualities: [
      { id: 'high', label: 'Yüksek' },
      { id: 'medium', label: 'Orta' },
      { id: 'low', label: 'Taslak' },
    ],
    maxRefs: 16,
    seed: false,
    cost: (_size, quality) => (quality === 'low' ? 0.02 : quality === 'medium' ? 0.07 : 0.21),
  },
  {
    id: 'bfl/flux-3.1-image',
    label: 'FLUX 3.1 Image',
    provider: 'bfl',
    bestFor: 'En yeni FLUX; yazı ve tipografi kalitesi yüksek, ucuz 4K banner',
    call: 'image',
    aspects: ALL_ASPECTS,
    sizes: [
      { id: '1024', label: '1 MP' },
      { id: '1536', label: '2,4 MP' },
      { id: '2048', label: '4 MP' },
      { id: '2560', label: '6,5 MP' },
    ],
    maxRefs: 10,
    seed: true,
    cost: table({ '1024': 0.015, '1536': 0.021, '2048': 0.03, '2560': 0.065 }, 0.03),
  },
  {
    id: 'bfl/flux-3-image-klein',
    label: 'FLUX 3 Klein',
    provider: 'bfl',
    bestFor: 'Çok ucuz ve hızlı; toplu emoji, taslak ve deneme üretimi',
    call: 'image',
    aspects: ALL_ASPECTS,
    sizes: [
      { id: '1024', label: '1 MP' },
      { id: '1536', label: '2,4 MP' },
      { id: '2048', label: '4 MP' },
    ],
    maxRefs: 4,
    seed: true,
    cost: table({ '768': 0.008, '1024': 0.009, '1536': 0.011, '2048': 0.014 }, 0.014),
  },
  {
    id: 'microsoft/mai-image-2.7',
    label: 'MAI-Image 2.7 (Microsoft)',
    provider: 'microsoft',
    bestFor: 'Temiz, parlak illüstrasyon; karakter ve sticker, net düzenleme',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    sizes: [{ id: 'default', label: 'Standart' }],
    maxRefs: 4,
    seed: false,
    // Token-priced; a high-quality square is held at this ceiling.
    cost: () => 0.08,
  },
  {
    id: 'microsoft/mai-image-2.7-flash',
    label: 'MAI-Image 2.7 Flash (Microsoft)',
    provider: 'microsoft',
    bestFor: 'MAI 2.7’nin hızlı ve ucuz hali; toplu sticker ve emoji',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    sizes: [{ id: 'default', label: 'Standart' }],
    maxRefs: 4,
    seed: false,
    cost: () => 0.03,
  },
  {
    id: 'minimax/minimax-h3-image',
    label: 'MiniMax H3 Image',
    provider: 'minimax',
    bestFor: '16 referansla maskotu sabit tutar; ucuz sticker ve emoji serisi',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'],
    sizes: [{ id: 'default', label: 'Standart' }],
    maxRefs: 16,
    seed: true,
    cost: () => 0.03,
  },
  {
    id: 'recraft/recraft-v4.1-flash-v2',
    label: 'Recraft V4.1 Flash V2',
    provider: 'recraft',
    bestFor: 'Çok ucuz ikon, emoji ve vektör tarzı çizim; toplu üretim',
    call: 'image',
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '2:1', '1:2'],
    sizes: [{ id: 'default', label: 'Standart' }],
    maxRefs: 0,
    seed: false,
    cost: () => 0.007,
  },
]

const P720 = { id: '720p', label: '720p' }
const P1080 = { id: '1080p', label: '1080p' }

export const VIDEO_ENGINES: VideoEngine[] = [
  {
    id: 'google/veo-3.1-lite-generate-001',
    label: 'Veo 3.1 Lite',
    provider: 'google',
    bestFor: 'Ucuz ve hızlı; GIF ve kısa tanıtım hareketi',
    aspects: ['16:9', '9:16'],
    resolutions: [P720, P1080],
    durations: [4, 6, 8],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res, audio) => (res === '1080p' ? (audio ? 0.08 : 0.05) : audio ? 0.05 : 0.03),
  },
  {
    id: 'google/veo-3.1-fast-generate-001',
    label: 'Veo 3.1 Fast',
    provider: 'google',
    bestFor: 'Tam Veo kalitesine yakın, yarı fiyat; seslendirmeli reklam klibi',
    aspects: ['16:9', '9:16'],
    resolutions: [P720, P1080, { id: '4k', label: '4K' }],
    durations: [4, 6, 8],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res, audio) => (res === '4k' ? (audio ? 0.35 : 0.3) : audio ? 0.15 : 0.1),
  },
  {
    id: 'google/veo-3.1-generate-001',
    label: 'Veo 3.1',
    provider: 'google',
    bestFor: 'En gerçekçi sinematik çekim, doğal ses ve 4K',
    aspects: ['16:9', '9:16'],
    resolutions: [P720, P1080, { id: '4k', label: '4K' }],
    durations: [4, 6, 8],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res, audio) => (res === '4k' ? (audio ? 0.6 : 0.4) : audio ? 0.4 : 0.2),
  },
  {
    id: 'klingai/kling-v3.0-i2v',
    label: 'Kling 3.0',
    provider: 'klingai',
    bestFor: 'Karakter ve maskot animasyonu: yüz ve kostüm sabit, akıcı vücut hareketi, mimik',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [P1080],
    durations: [5, 10],
    audio: true,
    modes: [
      { id: 'pro', label: 'Pro' },
      { id: 'std', label: 'Standart' },
    ],
    seed: false,
    negativePrompt: true,
    costPerSecond: (_res, audio, mode) => (mode === 'std' ? (audio ? 0.252 : 0.168) : audio ? 0.336 : 0.224),
  },
  {
    id: 'klingai/kling-v2.6-i2v',
    label: 'Kling 2.6',
    provider: 'klingai',
    bestFor: 'Ucuz karakter/maskot animasyonu; sticker ve tepki klipleri',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [P1080],
    durations: [5, 10],
    audio: true,
    modes: [
      { id: 'pro', label: 'Pro' },
      { id: 'std', label: 'Standart' },
    ],
    seed: false,
    negativePrompt: true,
    costPerSecond: (_res, audio, mode) => (mode === 'std' ? 0.042 : audio ? 0.14 : 0.07),
  },
  {
    id: 'minimax/minimax-h3',
    label: 'Hailuo H3 (MiniMax)',
    provider: 'minimax',
    bestFor: 'Güçlü fizik ve hızlı aksiyon; gol, şut, zıplama gibi dinamik sahneler',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [
      { id: '768p', label: '768p' },
      { id: '2k', label: '2K' },
    ],
    durations: [6, 10],
    audio: false,
    seed: false,
    costPerSecond: (res) => (res === '2k' ? 0.13 : 0.08),
  },
  {
    id: 'alibaba/wan-v3.0-video',
    label: 'Wan 3.0',
    provider: 'alibaba',
    bestFor: 'Uzun klip (30 sn’ye kadar), senkron ses, ilk/son kare kontrolü',
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: [{ id: '480p', label: '480p' }, P720, P1080],
    durations: [5, 10, 15],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res) => (res === '1080p' ? 0.2 : res === '720p' ? 0.1 : 0.05),
  },
  {
    id: 'spacexai/grok-imagine-video-1.5',
    label: 'Grok Imagine Video 1.5',
    provider: 'xai',
    bestFor: 'Canlı, eğlenceli sosyal medya klipleri; hızlı üretim',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [{ id: '480p', label: '480p' }, P720],
    durations: [6, 10],
    audio: true,
    seed: false,
    costPerSecond: (res) => (res === '720p' ? 0.14 : 0.08),
  },
  {
    id: 'spacexai/grok-imagine-video-1.5-lite',
    label: 'Grok Imagine Video 1.5 Lite',
    provider: 'xai',
    bestFor: 'En ucuz video; toplu hareketli sticker ve GIF',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [{ id: '480p', label: '480p' }, P720],
    durations: [6, 10],
    audio: true,
    seed: false,
    costPerSecond: (res) => (res === '720p' ? 0.03 : 0.02),
  },
  {
    id: 'bfl/flux-3.1-video',
    label: 'FLUX 3.1 Video',
    provider: 'bfl',
    bestFor: 'En yeni FLUX videosu; görseli sadık hareketlendirir, senkron ses, ucuz 1080p',
    aspects: ['16:9', '9:16', '1:1'],
    resolutions: [P720, P1080],
    durations: [5, 10],
    audio: true,
    seed: true,
    costPerSecond: (res) => (res === '1080p' ? 0.11 : 0.06),
  },
  {
    id: 'alibaba/happywan',
    label: 'HappyWan (Alibaba)',
    provider: 'alibaba',
    bestFor: 'Referanstan karakter videosu; ilk/son kare, maskotu sahneden sahneye aynı tutar',
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: [{ id: '480p', label: '480p' }, P720, P1080],
    durations: [5, 10],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res) => (res === '1080p' ? 0.2 : res === '720p' ? 0.1 : 0.05),
  },
  {
    id: 'alibaba/happywan-prime',
    label: 'HappyWan Prime (Alibaba)',
    provider: 'alibaba',
    bestFor: 'HappyWan’ın hızlı hali; aynı kalite, daha kısa bekleme',
    aspects: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: [{ id: '480p', label: '480p' }, P720, P1080],
    durations: [5, 10],
    audio: true,
    seed: true,
    negativePrompt: true,
    costPerSecond: (res) => (res === '1080p' ? 0.28 : res === '720p' ? 0.14 : 0.068),
  },
]

export const DEFAULT_IMAGE_ENGINE: ImageEngineId = 'google/gemini-3.1-flash-image'
export const DEFAULT_VIDEO_ENGINE: VideoEngineId = 'google/veo-3.1-lite-generate-001'

export type ImageSettings = {
  engine: ImageEngineId
  size: string
  quality?: string
  style?: string
  seed?: number
  transparent?: boolean
}

export type VideoSettings = {
  engine: VideoEngineId
  resolution: string
  duration: number
  mode?: string
  seed?: number
  negativePrompt?: string
}

export const imageEngineOf = (id: unknown) => IMAGE_ENGINES.find((e) => e.id === id) ?? null
export const videoEngineOf = (id: unknown) => VIDEO_ENGINES.find((e) => e.id === id) ?? null

const pick = (choices: Choice[] | undefined, value: unknown) => (choices?.length ? (choices.find((c) => c.id === value) ?? choices[0]).id : undefined)

const cleanSeed = (value: unknown) => {
  const n = Number(value)
  return Number.isInteger(n) && n >= 0 && n <= 2_147_483_647 ? n : undefined
}

/** Anything the form sent, reduced to what the chosen model really offers. Unknown models give null. */
export function cleanImageSettings(raw: unknown): ImageSettings | null {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const engine = imageEngineOf(value.engine)
  if (!engine) return null
  return {
    engine: engine.id,
    size: pick(engine.sizes, value.size) ?? 'default',
    quality: pick(engine.qualities, value.quality),
    style: pick(engine.styles, value.style),
    seed: engine.seed ? cleanSeed(value.seed) : undefined,
    transparent: engine.transparent ? value.transparent === true : undefined,
  }
}

export function cleanVideoSettings(raw: unknown): VideoSettings | null {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const engine = videoEngineOf(value.engine)
  if (!engine) return null
  const duration = engine.durations.find((d) => d === Number(value.duration)) ?? engine.durations[0]
  const negative = engine.negativePrompt && typeof value.negativePrompt === 'string' ? value.negativePrompt.trim().slice(0, 2000) : ''
  return {
    engine: engine.id,
    resolution: pick(engine.resolutions, value.resolution) ?? engine.resolutions[0].id,
    duration,
    mode: pick(engine.modes, value.mode),
    seed: engine.seed ? cleanSeed(value.seed) : undefined,
    negativePrompt: negative || undefined,
  }
}

export function imageSettingsCost(settings: ImageSettings) {
  const engine = imageEngineOf(settings.engine)
  return engine ? engine.cost(settings.size, settings.quality, settings.style) : 0
}

export function videoSettingsCost(settings: VideoSettings, audio: boolean) {
  const engine = videoEngineOf(settings.engine)
  if (!engine) return 0
  return engine.costPerSecond(settings.resolution, audio && engine.audio, settings.mode) * settings.duration
}

/** The closest ratio a model offers to the one asked for, so a 4:5 banner still renders on a model without 4:5. */
export function nearestAspect(aspects: string[], wanted: string) {
  if (aspects.includes(wanted)) return wanted
  const ratio = (value: string) => {
    const [w, h] = value.split(':').map(Number)
    return w / h
  }
  const goal = ratio(wanted)
  return aspects.reduce((best, a) => (Math.abs(Math.log(ratio(a) / goal)) < Math.abs(Math.log(ratio(best) / goal)) ? a : best), aspects[0])
}

export const ENGINE_PROVIDERS = Object.keys(PROVIDER_LABELS) as EngineProvider[]
