import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import ffmpegPath from 'ffmpeg-static'
import sharp from 'sharp'
import {
  EMOJI_MAX_BYTES,
  EMOJI_SIDE,
  EMOJI_VIDEO_SECONDS,
  LEGIBLE_SCORE,
  TG_THEMES,
  type EmojiHalo,
  type EmojiLayout,
  type EmojiMotion,
} from '@/lib/studio-emoji-shared'

const run = promisify(execFile)
const WORK = 400
const MOTION_SIDE = 200
const FPS = 30
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 }
const DARK_RING = '#0b1220'
const LIGHT_RING = '#e6ebf2'
/** Ring width on a 400 px working tile: about 2 px once shrunk to 100. */
const RING = 8

type Rgb = [number, number, number]
const hexRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const THEME_RGB = { light: hexRgb(TG_THEMES.light.bg), dark: hexRgb(TG_THEMES.dark.bg) }

const channel = (v: number) => {
  const c = v / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** Makes the background transparent when the picture came with a flat one (corners of one colour). */
async function clearBackground(image: Buffer) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const at = (x: number, y: number) => (y * w + x) * 4
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)]
  const opaque = corners.every((i) => data[i + 3] > 240)
  if (!opaque) return sharp(data, { raw: info }).png().toBuffer()
  const base = [0, 1, 2].map((c) => corners.reduce((s, i) => s + data[i + c], 0) / 4)
  const spread = Math.max(...corners.map((i) => Math.hypot(data[i] - base[0], data[i + 1] - base[1], data[i + 2] - base[2])))
  if (spread > 40) return sharp(data, { raw: info }).png().toBuffer()
  for (let i = 0; i < data.length; i += 4) {
    const d = Math.hypot(data[i] - base[0], data[i + 1] - base[1], data[i + 2] - base[2])
    if (d < 30) data[i + 3] = 0
    else if (d < 70) data[i + 3] = Math.round(data[i + 3] * ((d - 30) / 40))
  }
  return sharp(data, { raw: info }).png().toBuffer()
}

/** Cuts away empty transparent margins. */
async function tight(image: Buffer) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) throw new Error('Görselde görünen bir şey yok (tamamen saydam).')
  return sharp(data, { raw: info })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .png()
    .toBuffer()
}

/**
 * Share of the outline that stands out from a theme's background. Edge pixels decide whether a shape
 * reads; a white word keeps its edge on dark and loses it on white.
 */
export async function legibility(image: Buffer) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const lum = { light: luminance(...THEME_RGB.light), dark: luminance(...THEME_RGB.dark) }
  let edges = 0
  const seen = { light: 0, dark: 0 }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4
      if (data[i + 3] < 200) continue
      const near = [i - 4, i + 4, i - w * 4, i + w * 4].some((j) => data[j + 3] < 60)
      if (!near) continue
      edges++
      const l = luminance(data[i], data[i + 1], data[i + 2])
      if (contrast(l, lum.light) >= 1.6) seen.light++
      if (contrast(l, lum.dark) >= 1.6) seen.dark++
    }
  }
  if (!edges) return { light: 1, dark: 1 }
  return { light: seen.light / edges, dark: seen.dark / edges }
}

/** Draws a thin ring of one colour around the shape. */
async function ring(image: Buffer, color: string, width = RING) {
  const meta = await sharp(image).metadata()
  const w = meta.width ?? 0
  const h = meta.height ?? 0
  const alpha = await sharp(image).extractChannel('alpha').blur(Math.max(0.4, width / 2)).threshold(6).toBuffer()
  const halo = await sharp({ create: { width: w, height: h, channels: 3, background: color } })
    .joinChannel(alpha)
    .png()
    .toBuffer()
  return sharp(halo).composite([{ input: image }]).png().toBuffer()
}

function chosenHalo(wanted: EmojiHalo, score: { light: number; dark: number }): EmojiHalo {
  if (wanted !== 'auto') return wanted
  const lostLight = score.light < LEGIBLE_SCORE
  const lostDark = score.dark < LEGIBLE_SCORE
  if (lostLight && lostDark) return 'both'
  if (lostLight) return 'dark'
  if (lostDark) return 'light'
  return 'none'
}

async function applyHalo(image: Buffer, halo: EmojiHalo) {
  if (halo === 'dark') return ring(image, DARK_RING)
  if (halo === 'light') return ring(image, LIGHT_RING)
  if (halo === 'both') return ring(await ring(image, LIGHT_RING, RING * 0.6), DARK_RING, RING)
  return image
}

/** Places the picture on a transparent canvas, keeping a margin so the ring is never clipped. */
async function onCanvas(image: Buffer, width: number, height: number, margin: number) {
  const inner = await sharp(image)
    .resize(Math.round(width - margin * 2), Math.round(height - margin * 2), { fit: 'inside', withoutEnlargement: false, kernel: 'lanczos3' })
    .png()
    .toBuffer()
  const m = await sharp(inner).metadata()
  return sharp({ create: { width, height, channels: 4, background: CLEAR } })
    .composite([{ input: inner, left: Math.round((width - (m.width ?? 0)) / 2), top: Math.round((height - (m.height ?? 0)) / 2) }])
    .png()
    .toBuffer()
}

async function allLegible(cells: Buffer[]) {
  const scores = await Promise.all(cells.map(async (c) => legibility(await staticEmoji(c))))
  return scores.every((s) => s.light >= LEGIBLE_SCORE && s.dark >= LEGIBLE_SCORE)
}

/** Prepared art: one canvas per emoji at the working size, plus the strip it came from. */
export type EmojiArt = { cells: Buffer[]; halo: EmojiHalo; before: { light: number; dark: number } }

export async function prepareArt(files: Buffer[], layout: EmojiLayout, count: number, wanted: EmojiHalo): Promise<EmojiArt> {
  const cleaned = await Promise.all(files.map(async (f) => tight(await clearBackground(f))))
  if (layout === 'strip') {
    const art = cleaned[0]
    const m = await sharp(art).metadata()
    const ratio = (m.width ?? 1) / (m.height ?? 1)
    const pieces = Math.max(1, Math.min(40, count > 0 ? count : Math.round(ratio)))
    const strip = await onCanvas(art, pieces * WORK, WORK, WORK * 0.06)
    const plain = await Promise.all(
      Array.from({ length: pieces }, (_, i) => sharp(strip).extract({ left: i * WORK, top: 0, width: WORK, height: WORK }).png().toBuffer()),
    )
    // A word can mix colours (navy "Makro", yellow "bet"); the weakest piece decides the ring for all of them.
    // Measured at the 100 px Telegram shows; the working size hides edges that vanish once shrunk.
    const scores = await Promise.all(plain.map(async (c) => legibility(await staticEmoji(c))))
    const before = { light: Math.min(...scores.map((s) => s.light)), dark: Math.min(...scores.map((s) => s.dark)) }
    const cut = async (h: EmojiHalo) => {
      const ringed = await applyHalo(strip, h)
      return Promise.all(
        Array.from({ length: pieces }, (_, i) => sharp(ringed).extract({ left: i * WORK, top: 0, width: WORK, height: WORK }).png().toBuffer()),
      )
    }
    let halo = chosenHalo(wanted, before)
    let cells = await cut(halo)
    // One ring colour can rescue one piece and hide another (a light ring makes yellow vanish on white); fall back to the double ring.
    if (wanted === 'auto' && halo !== 'both' && !(await allLegible(cells))) {
      halo = 'both'
      cells = await cut(halo)
    }
    return { cells, halo, before }
  }
  const framed = await Promise.all(cleaned.map((art) => onCanvas(art, WORK, WORK, WORK * 0.08)))
  const scores = await Promise.all(framed.map(async (c) => legibility(await staticEmoji(c))))
  const before = {
    light: Math.min(...scores.map((s) => s.light)),
    dark: Math.min(...scores.map((s) => s.dark)),
  }
  const halo = chosenHalo(wanted, before)
  const cells = await Promise.all(
    framed.map(async (c, i) => {
      const own = chosenHalo(wanted, scores[i])
      const ringed = await applyHalo(c, own)
      if (wanted !== 'auto' || own === 'both' || (await allLegible([ringed]))) return ringed
      return applyHalo(c, 'both')
    }),
  )
  return { cells, halo, before }
}

/** Static custom emoji: 100x100 WEBP under Telegram's size limit. */
export async function staticEmoji(cell: Buffer) {
  const small = sharp(cell).resize(EMOJI_SIDE, EMOJI_SIDE, { kernel: 'lanczos3' })
  const lossless = await small.clone().webp({ lossless: true }).toBuffer()
  if (lossless.length <= EMOJI_MAX_BYTES) return lossless
  for (const quality of [95, 85, 70, 55]) {
    const out = await small.clone().webp({ quality, alphaQuality: 100 }).toBuffer()
    if (out.length <= EMOJI_MAX_BYTES) return out
  }
  return small.webp({ quality: 40 }).toBuffer()
}

/** Light band crossing the whole strip once per loop, masked to the art so it never spills. */
function shineBand(width: number, height: number, t: number) {
  const band = height * 0.9
  const travel = width + band * 2
  const x = -band + travel * Math.min(1, t / 0.6)
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0.35"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect x="${x - band / 2}" y="0" width="${band}" height="${height}" fill="url(#g)" transform="skewX(-18)"/></svg>`,
  )
}

async function moveCell(cell: Buffer, motion: EmojiMotion, t: number, index: number) {
  const side = MOTION_SIDE
  if (motion === 'shine' || motion === 'none') return sharp(cell).resize(side, side).png().toBuffer()
  const turn = 2 * Math.PI * t
  let scale = 0.88
  let lift = 0
  if (motion === 'pulse') scale = 0.88 + 0.07 * (0.5 - 0.5 * Math.cos(turn))
  if (motion === 'bounce') lift = -side * 0.09 * Math.abs(Math.sin(turn))
  if (motion === 'wave') lift = -side * 0.07 * Math.sin(turn - index * 0.7)
  const size = Math.round(side * scale)
  const art = await sharp(cell).resize(size, size).png().toBuffer()
  const left = Math.round((side - size) / 2)
  const top = Math.max(0, Math.min(side - size, Math.round((side - size) / 2 + lift)))
  return sharp({ create: { width: side, height: side, channels: 4, background: CLEAR } })
    .composite([{ input: art, left, top }])
    .png()
    .toBuffer()
}

const VIDEO_STEPS = [
  { crf: 24, rate: '0' },
  { crf: 32, rate: '160k' },
  { crf: 40, rate: '110k' },
  { crf: 48, rate: '80k' },
  { crf: 56, rate: '50k' },
]

async function encode(dir: string, out: string) {
  const ffmpeg = ffmpegPath as unknown as string
  if (!ffmpeg) throw new Error('ffmpeg bulunamadı.')
  let last: Buffer | null = null
  for (const step of VIDEO_STEPS) {
    await run(ffmpeg, [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-framerate', String(FPS), '-i', path.join(dir, 'f%03d.png'),
      '-vf', `scale=${EMOJI_SIDE}:${EMOJI_SIDE}:flags=lanczos,format=yuva420p`,
      '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', step.rate, '-crf', String(step.crf),
      '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-auto-alt-ref', '0', '-an', '-map_metadata', '-1',
      '-t', String(EMOJI_VIDEO_SECONDS), out,
    ])
    last = await readFile(out)
    if (last.length <= EMOJI_MAX_BYTES) return last
  }
  if (!last) throw new Error('Hareketli emoji kodlanamadı.')
  throw new Error(`Hareketli emoji ${Math.round(last.length / 1024)} KB oldu, Telegram en fazla 64 KB kabul ediyor. Daha sade bir hareket seç.`)
}

/** Animated custom emoji: every piece moves in step, so a split word stays one word while it moves. */
export async function animatedEmojis(cells: Buffer[], motion: EmojiMotion) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'emoji-'))
  try {
    const frames = FPS * EMOJI_VIDEO_SECONDS
    const strip = await sharp({ create: { width: cells.length * MOTION_SIDE, height: MOTION_SIDE, channels: 4, background: CLEAR } })
      .composite(await Promise.all(cells.map(async (c, i) => ({ input: await sharp(c).resize(MOTION_SIDE, MOTION_SIDE).png().toBuffer(), left: i * MOTION_SIDE, top: 0 }))))
      .png()
      .toBuffer()
    const dirs = cells.map((_, i) => path.join(dir, `t${i}`))
    await Promise.all(dirs.map((d) => import('node:fs/promises').then((fs) => fs.mkdir(d))))
    for (let f = 0; f < frames; f++) {
      const t = f / frames
      const frame =
        motion === 'shine'
          ? await sharp(strip).composite([{ input: shineBand(cells.length * MOTION_SIDE, MOTION_SIDE, t), blend: 'atop' }]).png().toBuffer()
          : strip
      await Promise.all(
        cells.map(async (_, i) => {
          const cut = await sharp(frame).extract({ left: i * MOTION_SIDE, top: 0, width: MOTION_SIDE, height: MOTION_SIDE }).png().toBuffer()
          const moved = await moveCell(cut, motion, t, i)
          await sharp(moved).toFile(path.join(dirs[i], `f${String(f).padStart(3, '0')}.png`))
        }),
      )
    }
    const out: Buffer[] = []
    for (let i = 0; i < cells.length; i++) out.push(await encode(dirs[i], path.join(dir, `t${i}.webm`)))
    return out
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
