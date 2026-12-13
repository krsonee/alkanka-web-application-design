import { NextResponse, type NextRequest } from 'next/server'
import { canPanel } from '@/lib/admin-auth'
import { rejectCrossSite } from '@/lib/same-origin'
import { storeFile } from '@/lib/studio'
import { animatedEmojis, legibility, prepareArt, staticEmoji } from '@/lib/studio-emoji'
import { publishEmojiPack } from '@/lib/studio-emoji-pack'
import {
  EMOJI_HALOS,
  EMOJI_LAYOUTS,
  EMOJI_MAX_FILES,
  EMOJI_MAX_TILES,
  EMOJI_MAX_UPLOAD,
  EMOJI_MOTIONS,
  LEGIBLE_SCORE,
  type EmojiBuild,
  type EmojiHalo,
  type EmojiLayout,
  type EmojiMotion,
  type EmojiTile,
} from '@/lib/studio-emoji-shared'
import { listBots } from '@/lib/telegram-mirror'

export const maxDuration = 300

const denied = () => NextResponse.json({ error: 'Oturum süresi doldu, tekrar giriş yap.' }, { status: 401 })
const pick = <T extends string>(list: { id: T }[], value: unknown, fallback: T): T =>
  list.some((x) => x.id === value) ? (value as T) : fallback
const kb = (b: Buffer) => Math.max(1, Math.round(b.length / 1024))
const dataUrl = (b: Buffer, mime: string) => `data:${mime};base64,${b.toString('base64')}`
const round = (n: number) => Math.round(n * 100) / 100

export async function GET() {
  if (!(await canPanel('studio'))) return denied()
  const bots = (await listBots()).map((b) => ({ id: b.id, name: b.name, username: b.username }))
  return NextResponse.json({ bots })
}

async function build(request: NextRequest) {
  const form = await request.formData()
  const files = form.getAll('file').filter((f): f is File => f instanceof File && f.size > 0)
  if (!files.length) return NextResponse.json({ error: 'Görsel seç.' }, { status: 400 })
  if (files.length > EMOJI_MAX_FILES) return NextResponse.json({ error: `Bir seferde en fazla ${EMOJI_MAX_FILES} görsel.` }, { status: 400 })
  if (files.reduce((s, f) => s + f.size, 0) > EMOJI_MAX_UPLOAD) {
    return NextResponse.json({ error: 'Görseller toplamda 4 MB\'ı geçmesin. Daha az ya da daha küçük görsel seç.' }, { status: 400 })
  }
  if (files.some((f) => !/^image\/(png|webp|jpeg)$/.test(f.type))) {
    return NextResponse.json({ error: 'Sadece PNG, WEBP ya da JPG görsel.' }, { status: 400 })
  }
  const layout = pick<EmojiLayout>(EMOJI_LAYOUTS, form.get('layout'), 'strip')
  const halo = pick<EmojiHalo>(EMOJI_HALOS, form.get('halo'), 'auto')
  const motion = pick<EmojiMotion>(EMOJI_MOTIONS, form.get('motion'), 'none')
  const count = Math.max(0, Math.min(EMOJI_MAX_TILES, Math.floor(Number(form.get('count')) || 0)))
  const emoji = String(form.get('emoji') ?? '✨').trim() || '✨'

  const buffers = await Promise.all(files.map(async (f) => Buffer.from(await f.arrayBuffer())))
  const art = await prepareArt(layout === 'strip' ? buffers.slice(0, 1) : buffers, layout, count, halo)
  if (art.cells.length > EMOJI_MAX_TILES) return NextResponse.json({ error: `En fazla ${EMOJI_MAX_TILES} parça.` }, { status: 400 })

  const stills = await Promise.all(art.cells.map(staticEmoji))
  const videos = motion === 'none' ? null : await animatedEmojis(art.cells, motion)
  const tiles: EmojiTile[] = []
  for (let i = 0; i < stills.length; i++) {
    const score = await legibility(stills[i])
    const video = videos?.[i] ?? null
    tiles.push({
      index: i,
      emoji,
      staticPath: await storeFile('emoji', stills[i], 'image/webp', 'webp'),
      videoPath: video ? await storeFile('emoji', video, 'video/webm', 'webm') : null,
      staticPreview: dataUrl(stills[i], 'image/webp'),
      videoPreview: video ? dataUrl(video, 'video/webm') : null,
      staticKb: kb(stills[i]),
      videoKb: video ? kb(video) : null,
      score: { light: round(score.light), dark: round(score.dark) },
    })
  }
  const notes: string[] = []
  const lost = tiles.filter((t) => t.score.light < LEGIBLE_SCORE || t.score.dark < LEGIBLE_SCORE)
  if (lost.length) notes.push(`${lost.length} parça bir temada zayıf görünüyor. Halka türünü "Çift halka" yap.`)
  if (art.halo !== 'none') notes.push(`Eklenen halka: ${EMOJI_HALOS.find((h) => h.id === art.halo)?.label}.`)
  const result: EmojiBuild = { tiles, halo: art.halo, before: { light: round(art.before.light), dark: round(art.before.dark) }, notes }
  return NextResponse.json(result)
}

export async function POST(request: NextRequest) {
  const crossSite = rejectCrossSite(request)
  if (crossSite) return crossSite
  if (!(await canPanel('studio'))) return denied()
  try {
    if ((request.headers.get('content-type') ?? '').includes('multipart/form-data')) return await build(request)
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
    const result = await publishEmojiPack({
      botId: Number(body.botId),
      owner: String(body.owner ?? ''),
      title: String(body.title ?? ''),
      slug: String(body.slug ?? ''),
      existing: String(body.existing ?? ''),
      items: Array.isArray(body.items) ? (body.items as { staticPath: string; videoPath: string | null; emoji: string }[]) : [],
    })
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'İşlem yapılamadı.'
    console.error('[studio-emoji]', error)
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
