import { del, put } from '@vercel/blob'
import { NextResponse, type NextRequest } from 'next/server'
import { getPanelSession } from '@/lib/panel-auth'
import { hitRateLimit, RATE_LIMIT_MESSAGE } from '@/lib/rate-limit'
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/withdrawals'
import { markUpdatesRead } from '@/lib/panel-updates'
import { isKnownUpdate, previousImages, saveCheck } from '@/lib/panel-update-checks'
import { CHECK_IMAGES_MAX, CHECK_NOTE_MAX } from '@/lib/panel-update-checks-shared'

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

export async function POST(request: NextRequest) {
  const session = await getPanelSession()
  if (!session) return fail('Oturumunuz kapanmış. Lütfen yeniden giriş yapınız.', 401)
  if (session.isOwner) return fail('Ana yönetici hesabı duyuru kontrolü göndermez.', 403)
  if (await hitRateLimit(`panel-kontrol:${session.username.toLowerCase()}`, 40, 600)) return fail(RATE_LIMIT_MESSAGE, 429)

  const form = await request.formData().catch(() => null)
  if (!form) return fail('Gönderim okunamadı.')
  const updateId = String(form.get('updateId') ?? '')
  const status = form.get('status') === 'issue' ? 'issue' : form.get('status') === 'ok' ? 'ok' : null
  const note = String(form.get('note') ?? '').trim().slice(0, CHECK_NOTE_MAX)
  const keep = form.get('keepImages') === '1'
  const files = form.getAll('images').filter((f): f is File => f instanceof File && f.size > 0)

  if (!isKnownUpdate(updateId)) return fail('Duyuru bulunamadı.')
  if (!status) return fail('Kontrol sonucunu seçiniz.')
  if (status === 'issue' && note.length < 5) return fail('Lütfen karşılaştığınız sorunu en az birkaç kelimeyle açıklayınız.')
  if (files.length > CHECK_IMAGES_MAX) return fail(`En fazla ${CHECK_IMAGES_MAX} görsel ekleyebilirsiniz.`)
  for (const f of files) {
    if (!IMAGE_TYPES[f.type]) return fail('Yalnızca PNG, JPG veya WEBP görsel ekleyebilirsiniz.')
    if (f.size > MAX_IMAGE_BYTES) return fail('Her görsel en fazla 5 MB olabilir.')
  }

  const before = await previousImages(session.username, updateId).catch(() => [])
  const uploaded: string[] = []
  try {
    for (const f of files) {
      const blob = await put(`panel-kontrol/${updateId}-${Date.now()}.${IMAGE_TYPES[f.type]}`, Buffer.from(await f.arrayBuffer()), {
        access: 'private',
        addRandomSuffix: true,
        contentType: f.type,
      })
      uploaded.push(blob.pathname)
    }
    const images = status === 'ok' ? [] : [...(keep ? before : []), ...uploaded].slice(-CHECK_IMAGES_MAX)
    await saveCheck({ username: session.username, updateId, status, note: status === 'ok' ? '' : note, images })
    await markUpdatesRead(session.username, [updateId])
    const dropped = before.filter((p) => !images.includes(p))
    if (dropped.length) await del(dropped).catch(() => {})
    return NextResponse.json({ ok: true, images: images.length, at: new Date().toISOString() })
  } catch (error) {
    if (uploaded.length) await del(uploaded).catch(() => {})
    console.error('[panel:update-check] kaydedilemedi', error)
    return fail('Kontrol kaydedilemedi. Lütfen tekrar deneyiniz.', 500)
  }
}
