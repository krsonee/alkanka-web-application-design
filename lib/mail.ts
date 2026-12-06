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

export async function sendMail(to: string, subject: string, html: string) {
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
      await transporter.sendMail({ from, to, subject, html, envelope: { from: user, to } })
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
  await sendMail(to, usedSubject(settings, kind), fillMail(usedHtml(settings, kind), { ad: name || 'Kanka', link: url, sure: minutes }))
}

export const sendVerifyMail = (to: string, name: string, url: string, minutes = 60) => sendTemplate('welcome', to, name, url, minutes)

export const sendResetMail = (to: string, url: string, name = '', minutes = 60) => sendTemplate('reset', to, name, url, minutes)
