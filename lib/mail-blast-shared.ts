/** Bulk mail to members who confirmed their e-mail: rules shared by the panel screen and the server. */

export type BlastAudience = 'verified' | 'tournament'
export type BlastStatus = 'waiting' | 'sending' | 'sent' | 'cancelled'

export type BlastItem = {
  id: number
  subject: string
  audience: BlastAudience
  audienceLabel: string
  status: BlastStatus
  sendAt: string
  total: number
  sent: number
  failed: number
  createdBy: string
  createdAt: string
  doneAt: string | null
}

export type BlastTemplate = { id: number; title: string; subject: string; html: string }

export type BlastOverview = {
  /** Members with a confirmed e-mail who did not leave the list. */
  reachable: number
  optedOut: number
  sentToday: number
  dailyLimit: number
}

export type BlastResult = { ok: true; message: string } | { ok: false; error: string }

export const BLAST_SUBJECT_MAX = 200
export const BLAST_HTML_MAX = 200_000
export const BLAST_TEMPLATES_MAX = 50
export const BLAST_MAX_WAITING = 10
export const BLAST_MAX_DAYS = 60
/** Mails per Türkiye day across every bulk send. Alibaba DirectMail stops above the account quota. */
export const BLAST_DAILY_DEFAULT = 2000
export const BLAST_DAILY_MAX = 50_000
export const BLAST_LIMIT_KEY = 'mail:blast-limit'

export const BLAST_TAGS = [
  { tag: '{{ad}}', hint: 'Üyenin kullanıcı adı' },
  { tag: '{{site}}', hint: 'Site adresi (alkanka.com)' },
  { tag: '{{iptal}}', hint: 'Listeden çıkma bağlantısı (yazmazsan mailin altına kendiliğinden eklenir)' },
] as const

export const escapeBlast = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function fillBlast(html: string, v: { ad: string; site: string; iptal: string }) {
  const values: Record<string, string> = { ad: escapeBlast(v.ad), site: escapeBlast(v.site), iptal: escapeBlast(v.iptal) }
  const body = /\{\{\s*iptal\s*\}\}/i.test(html) ? html : withLeaveFooter(html)
  return body.replace(/\{\{\s*(ad|site|iptal)\s*\}\}/gi, (_, key: string) => values[key.toLowerCase()] ?? '')
}

function withLeaveFooter(html: string) {
  const footer = `<div style="padding:18px 12px;text-align:center;font-family:Arial,sans-serif;font-size:12px;color:#6b7385">Bu maili AL KANKA üyesi olduğun için aldın. Bu tür mailleri almak istemiyorsan <a href="{{iptal}}" style="color:#9aa3b5">listeden çık</a>.</div>`
  return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${footer}</body>`) : `${html}${footer}`
}

type Clean<T> = { ok: true; value: T } | { ok: false; error: string }

export function cleanBlast(input: { subject?: unknown; html?: unknown }): Clean<{ subject: string; html: string }> {
  const subject = String(input.subject ?? '').replace(/[\r\n]+/g, ' ').trim()
  const html = String(input.html ?? '')
  if (!subject) return { ok: false, error: 'Konu boş olamaz.' }
  if (subject.length > BLAST_SUBJECT_MAX) return { ok: false, error: `Konu en fazla ${BLAST_SUBJECT_MAX} karakter olabilir.` }
  if (!html.trim()) return { ok: false, error: 'Mail içeriği boş olamaz.' }
  if (html.length > BLAST_HTML_MAX) return { ok: false, error: 'Mail içeriği çok uzun (en fazla 200.000 karakter).' }
  return { ok: true, value: { subject, html } }
}

export function blastLayout(title: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#0b0f17;font-family:Arial,sans-serif;color:#e6e9ef">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#121826;border:1px solid #2a3142;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;color:#f2b632;letter-spacing:1px">AL KANKA</td></tr>
<tr><td style="padding-top:20px;font-size:20px;font-weight:bold;line-height:1.35">${title}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#c3cad8">${body}</td></tr>
<tr><td style="padding-top:24px"><a href="${cta.url}" style="display:inline-block;background:#f2b632;color:#0b0f17;text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:10px">${cta.label}</a></td></tr>
</table></td></tr></table></body></html>`
}

/** Ready templates. The bracketed parts are for staff to rewrite before sending. */
export const BLAST_PRESETS: { key: string; title: string; subject: string; html: string }[] = [
  {
    key: 'turnuva',
    title: 'Turnuva duyurusu',
    subject: 'Yeni turnuva açıldı: [Turnuva adı]',
    html: blastLayout(
      'Selam {{ad}}, yeni turnuva başlıyor',
      '<b>[Turnuva adı]</b> kayıtları açıldı.<br><br>Oyun: [Oyun]<br>Başlangıç: [Tarih ve saat]<br>Ödül havuzu: [Ödül]<br><br>Kontenjan dolmadan yerini al.',
      { label: 'Turnuvaya katıl', url: '{{site}}/turnuvalar' },
    ),
  },
  {
    key: 'turnuva-son-cagri',
    title: 'Turnuva: kayıtlar kapanıyor',
    subject: 'Son çağrı: [Turnuva adı] kayıtları kapanıyor',
    html: blastLayout(
      '{{ad}}, kayıtlar kapanmak üzere',
      '<b>[Turnuva adı]</b> için kayıtlar <b>[Kapanış saati]</b> itibarıyla kapanıyor.<br><br>Kalan yer: [Kalan kontenjan]<br>Ödül havuzu: [Ödül]<br><br>Yerini kaçırma, kayıt bir dakika sürer.',
      { label: 'Hemen kayıt ol', url: '{{site}}/turnuvalar' },
    ),
  },
  {
    key: 'turnuva-basladi',
    title: 'Turnuva: başladı',
    subject: '[Turnuva adı] başladı, masan hazır',
    html: blastLayout(
      'Selam {{ad}}, turnuva başladı',
      '<b>[Turnuva adı]</b> şu an oynanıyor.<br><br>[Maç ve masaya giriş bilgisi]<br><br>Turnuva sayfasından eşleşmeni ve maç saatini görebilirsin.',
      { label: 'Turnuvaya git', url: '{{site}}/turnuvalar' },
    ),
  },
  {
    key: 'turnuva-sonuc',
    title: 'Turnuva: sonuçlar',
    subject: '[Turnuva adı] sona erdi, şampiyon belli oldu',
    html: blastLayout(
      '[Turnuva adı] tamamlandı',
      'Selam {{ad}}, turnuva sona erdi.<br><br>Şampiyon: <b>[Şampiyon]</b><br>İkinci: [İkinci]<br>Üçüncü: [Üçüncü]<br><br>[Ödül bilgisi]<br><br>Sıradaki turnuvada görüşmek üzere.',
      { label: 'Yeni turnuvaları gör', url: '{{site}}/turnuvalar' },
    ),
  },
  {
    key: 'kampanya',
    title: 'Kampanya duyurusu',
    subject: '[Kampanya adı] AL KANKA’da',
    html: blastLayout(
      '{{ad}}, sana özel bir kampanya var',
      '<b>[Kampanya adı]</b><br><br>[Kampanyanın kısa açıklaması, şartları ve son tarihi]',
      { label: 'Kampanyayı gör', url: '{{site}}/kampanyalar' },
    ),
  },
  {
    key: 'sponsor',
    title: 'Yeni sponsor',
    subject: 'Yeni sponsorumuz: [Sponsor adı]',
    html: blastLayout(
      'AL KANKA ailesine yeni bir sponsor katıldı',
      'Selam {{ad}}, <b>[Sponsor adı]</b> artık sponsorumuz.<br><br>[Hoş geldin bonusu ve sponsora özel kampanyalar]',
      { label: 'Sponsoru incele', url: '{{site}}/sponsorlar' },
    ),
  },
  {
    key: 'genel',
    title: 'Genel duyuru',
    subject: '[Konu]',
    html: blastLayout('Selam {{ad}}', '[Duyuru metni]', { label: 'Siteye git', url: '{{site}}' }),
  },
]

export const STATUS_TEXT: Record<BlastStatus, string> = {
  waiting: 'Bekliyor',
  sending: 'Gönderiliyor',
  sent: 'Gönderildi',
  cancelled: 'İptal edildi',
}
