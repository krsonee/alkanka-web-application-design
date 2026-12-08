import 'server-only'
import nodemailer from 'nodemailer'
import { getMailSettings } from '@/lib/mail-settings'
import { fillMail, usedHtml, usedSubject, type MailKind } from '@/lib/mail-settings-shared'

// Alibaba DirectMail Singapore. Login address and From must be the same mailbox.
const SINGAPORE_HOSTS = ['smtpdm-ap-southeast-1.aliyuncs.com', 'smtpdm-ap-southeast-1.aliyun.com']

export const mailEnabled = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)

function smtpUser() {
  return (process.env.SMTP_USER || '').trim()
}

function candidateHosts() {
  const configured = (process.env.SMTP_HOST || '').trim()
  if (!/aliyun|aliyuncs/i.test(configured)) return configured ? [configured] : []
  // smtpdm.aliyun.com is the China host. This account is Singapore; that host answers 535.
  if (/^smtpdm\.aliyun\.com$/i.test(configured)) return [...SINGAPORE_HOSTS]
  return [...new Set([configured, ...SINGAPORE_HOSTS])]
}

/** Alibaba drops the message when From is not the SMTP login address. */
function fromHeader() {
  const user = smtpUser()
  const raw = (process.env.MAIL_FROM || '').trim()
  const named = raw.match(/^(.*)<([^>]+)>\s*$/)
  const email = (named?.[2] || raw).trim().toLowerCase()
  const name = (named?.[1] || 'AL KANKA').trim().replace(/^["']|["']$/g, '') || 'AL KANKA'
  if (user && email && email !== user.toLowerCase()) {
    console.error('[mail] MAIL_FROM SMTP kullanıcısı değil, gönderen olarak SMTP adresi kullanılacak')
  }
  return `${name} <${user}>`
}

/** Plain-text twin of an HTML mail. HTML-only mail is far more likely to land in Gmail spam. */
export function htmlToText(html: string) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script|head|title)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const text = label.replace(/<[^>]+>/g, '').trim()
      return text && text !== href ? `${text}: ${href}` : href
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#8199;|&#847;|&zwnj;/g, ' ')
    .replace(/&middot;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export async function sendMail(to: string, subject: string, html: string, text = htmlToText(html), headers?: Record<string, string>) {
  const user = smtpUser()
  const pass = (process.env.SMTP_PASS || '').trim()
  const port = Number(process.env.SMTP_PORT || 465)
  const hosts = candidateHosts()
  if (!user || !pass || hosts.length === 0) {
    console.error('[mail] SMTP ayarı eksik, e-posta gönderilmedi')
    throw new Error('SMTP ayarı eksik')
  }
  const from = fromHeader()
  let last = 'SMTP gönderilemedi'
  for (const host of hosts) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 25_000,
      tls: { servername: host },
    })
    try {
      const info = await transporter.sendMail({ from, to, subject, html, text, headers, envelope: { from: user, to } })
      console.log('[mail] gönderildi', host, to.split('@')[1] ?? '?', String(info.response ?? '').slice(0, 120))
      return
    } catch (err) {
      last = err instanceof Error ? err.message : String(err)
      console.error('[mail] gönderilemedi', host, last.slice(0, 300))
    } finally {
      transporter.close()
    }
  }
  throw new Error(last)
}

/** Uses the template saved in the panel, or the built-in one when the panel field is empty. */
async function sendTemplate(kind: MailKind, to: string, name: string, url: string, minutes: number) {
  const settings = await getMailSettings()
  const subject = usedSubject(settings, kind)
  // Templates exported from mail builders keep their preheader placeholder; inboxes show it as the preview line.
  const html = fillMail(usedHtml(settings, kind), { ad: name || 'Kanka', link: url, sure: minutes }).replace(/%PRE%/g, subject)
  await sendMail(to, subject, html)
}

export const sendVerifyMail = (to: string, name: string, url: string, minutes = 60) => sendTemplate('welcome', to, name, url, minutes)

export const sendResetMail = (to: string, url: string, name = '', minutes = 60) => sendTemplate('reset', to, name, url, minutes)
