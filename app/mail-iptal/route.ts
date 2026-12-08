import { leaveTokenOk, optIn, optOut } from '@/lib/mail-blast'

export const dynamic = 'force-dynamic'

const page = (title: string, body: string, form = '') =>
  new Response(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f17;font-family:Arial,sans-serif;color:#e6e9ef;padding:16px">
<main style="max-width:420px;width:100%;background:#121826;border:1px solid #2a3142;border-radius:16px;padding:28px">
<div style="font-weight:bold;color:#f2b632;letter-spacing:1px">AL KANKA</div>
<h1 style="font-size:20px;margin:18px 0 8px">${title}</h1>
<p style="font-size:15px;line-height:1.6;color:#aab2c2;margin:0">${body}</p>${form}
</main></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
  )

const attr = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const button = (u: string, t: string, action: 'leave' | 'join', label: string) =>
  `<form method="post" style="margin-top:20px"><input type="hidden" name="u" value="${attr(u)}"><input type="hidden" name="t" value="${attr(t)}"><input type="hidden" name="do" value="${action}">
<button style="background:#f2b632;color:#0b0f17;border:0;font-weight:bold;padding:12px 22px;border-radius:10px;font-size:15px;cursor:pointer">${label}</button></form>`

/** The link in the mail only shows a confirm button: mail scanners open links, so leaving takes a POST. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const u = url.searchParams.get('u') ?? ''
  const t = url.searchParams.get('t') ?? ''
  if (!leaveTokenOk(u, t)) return page('Bağlantı geçersiz', 'Bu bağlantı eksik ya da bozuk. Mailin altındaki bağlantıyı yeniden aç.')
  return page('Toplu maillerden çık', 'Turnuva, kampanya ve sponsor duyurusu maillerini artık almak istemiyorsan aşağıdaki butona bas. Şifre ve hesap mailleri yine gelir.', button(u, t, 'leave', 'Listeden çık'))
}

export async function POST(req: Request) {
  const url = new URL(req.url)
  const form = await req.formData().catch(() => null)
  const u = String(form?.get('u') ?? url.searchParams.get('u') ?? '')
  const t = String(form?.get('t') ?? url.searchParams.get('t') ?? '')
  if (!leaveTokenOk(u, t)) return page('Bağlantı geçersiz', 'Bu bağlantı eksik ya da bozuk.')
  if (form?.get('do') === 'join') {
    await optIn(u)
    return page('Yeniden listedesin', 'Turnuva ve kampanya duyurularını yine mail ile alacaksın.')
  }
  // Mail apps' one-click unsubscribe posts here without a form body.
  await optOut(u)
  return page('Listeden çıktın', 'Artık toplu duyuru maili almayacaksın. Yanlışlıkla bastıysan geri dönebilirsin.', button(u, t, 'join', 'Yeniden listeye gir'))
}
