export type MailTemplate = { subject: string; html: string }

export type MailSettings = {
  /** Off: new members sign in without confirming their e-mail and no welcome mail is sent. */
  verifyRequired: boolean
  welcome: MailTemplate
  reset: MailTemplate
}

export type MailKind = 'welcome' | 'reset'

export const MAIL_SETTINGS_KEY = 'mail:settings'
export const MAX_SUBJECT = 200
export const MAX_HTML = 200_000

export const MAIL_TAGS = [
  { tag: '{{ad}}', hint: 'Üyenin kullanıcı adı' },
  { tag: '{{link}}', hint: 'Onay ya da şifre bağlantısı (zorunlu)' },
  { tag: '{{sure}}', hint: 'Bağlantının kaç dakika geçerli olduğu' },
] as const

export const DEFAULT_SUBJECTS: Record<MailKind, string> = {
  welcome: 'AL KANKA’ya hoş geldin, hesabını onayla',
  reset: 'AL KANKA şifre sıfırlama',
}

export const EMPTY_MAIL_SETTINGS: MailSettings = {
  verifyRequired: true,
  welcome: { subject: '', html: '' },
  reset: { subject: '', html: '' },
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function layout(title: string, body: string, cta: { label: string; url: string }) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#0b0f17;font-family:Arial,sans-serif;color:#e6e9ef">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#121826;border:1px solid #2a3142;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;color:#f2b632;letter-spacing:1px">AL KANKA</td></tr>
<tr><td style="padding-top:20px;font-size:18px;font-weight:bold">${title}</td></tr>
<tr><td style="padding-top:12px;font-size:14px;line-height:1.6;color:#aab2c2">${body}</td></tr>
<tr><td style="padding-top:24px"><a href="${cta.url}" style="display:inline-block;background:#f2b632;color:#0b0f17;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px">${cta.label}</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#6b7385">Bu işlemi sen yapmadıysan bu e-postayı yok sayabilirsin.</td></tr>
</table></td></tr></table></body></html>`
}

export const DEFAULT_HTML: Record<MailKind, string> = {
  welcome: layout(
    'Hoş geldin {{ad}}',
    'AL KANKA ailesine katıldığın için teşekkürler. Hesabını aktif etmek için aşağıdaki butona tıkla; tıkladığında giriş de yapmış olursun. Bağlantı {{sure}} dakika geçerlidir.<br><br>Hesabın aktif olunca günlük görevler, turnuvalar, oyunlar ve market seni bekliyor.',
    { label: 'Hesabımı onayla', url: '{{link}}' },
  ),
  reset: layout(
    'Şifreni sıfırla {{ad}}',
    'Yeni şifre belirlemek için aşağıdaki butona tıkla. Bağlantı {{sure}} dakika geçerli ve tek kullanımlıktır.',
    { label: 'Yeni şifre belirle', url: '{{link}}' },
  ),
}

export type MailValues = { ad: string; link: string; sure: number }

/** Fills the tags; every value is escaped so a member name can never inject markup. */
export function fillMail(html: string, v: MailValues) {
  const values: Record<string, string> = { ad: escapeHtml(v.ad), link: escapeHtml(v.link), sure: String(v.sure) }
  return html.replace(/\{\{\s*(ad|link|sure)\s*\}\}/gi, (_, key: string) => values[key.toLowerCase()] ?? '')
}

export const usedHtml = (s: MailSettings, kind: MailKind) => s[kind].html.trim() || DEFAULT_HTML[kind]
export const usedSubject = (s: MailSettings, kind: MailKind) => s[kind].subject.trim() || DEFAULT_SUBJECTS[kind]

export function templateFault(t: MailTemplate): string | null {
  if (t.subject.length > MAX_SUBJECT) return `Konu en fazla ${MAX_SUBJECT} karakter olabilir.`
  if (t.html.length > MAX_HTML) return 'HTML çok uzun (en fazla 200.000 karakter).'
  if (t.html.trim() && !/\{\{\s*link\s*\}\}/i.test(t.html)) return 'Şablonda {{link}} yok: üye bağlantıya ulaşamaz.'
  return null
}
