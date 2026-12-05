import { get } from '@vercel/blob'
import { NextResponse, type NextRequest } from 'next/server'
import { getPanelSession } from '@/lib/panel-auth'
import { isCheckImage } from '@/lib/panel-update-checks'

const notFound = () => new NextResponse('Not found', { status: 404 })

/** Staff answers are for the owner only, the uploader included. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const session = await getPanelSession()
  if (!session?.isOwner) return notFound()
  const { name } = await params
  if (!/^[a-z0-9._-]+$/i.test(name)) return notFound()
  const path = `panel-kontrol/${name}`
  if (!(await isCheckImage(path).catch(() => false))) return notFound()
  try {
    const result = await get(path, { access: 'private' })
    if (!result?.stream) return notFound()
    return new NextResponse(result.stream, {
      headers: { 'Content-Type': result.blob.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch {
    return notFound()
  }
}
