import 'server-only'
import nodemailer from 'nodemailer'
import { getMailSettings } from '@/lib/mail-settings'
import { fillMail, usedHtml, usedSubject, type MailKind } from '@/lib/mail-settings-shared'

// Works with any SMTP provider. Alibaba Cloud DirectMail: SMTP_HOST=smtpdm.aliyun.com, SMTP_PORT=465.
export const mailEnabled = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)

const transporter = mailEnabled
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 465),
      secure: Number(process.env.SMTP_PORT ?? 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
    })
  : null

export async function sendMail(to: string, subject: string, html: string) {
  if (!transporter) {
    console.warn('[mail] SMTP ayarlı değil, e-posta gönderilmedi:', subject)
    return
  }
  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? `AL KANKA <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  })
}

/** Uses the template saved in the panel, or the built-in one when the panel field is empty. */
async function sendTemplate(kind: MailKind, to: string, name: string, url: string, minutes: number) {
  const settings = await getMailSettings()
  await sendMail(to, usedSubject(settings, kind), fillMail(usedHtml(settings, kind), { ad: name || 'Kanka', link: url, sure: minutes }))
}

export const sendVerifyMail = (to: string, name: string, url: string, minutes = 60) => sendTemplate('welcome', to, name, url, minutes)

export const sendResetMail = (to: string, url: string, name = '', minutes = 60) => sendTemplate('reset', to, name, url, minutes)
