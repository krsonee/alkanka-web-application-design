import 'server-only'
import { getContent, setContent } from '@/lib/content'
import {
  EMPTY_MAIL_SETTINGS,
  MAIL_SETTINGS_KEY,
  templateFault,
  type MailSettings,
  type MailTemplate,
} from '@/lib/mail-settings-shared'

const cleanTemplate = (t: Partial<MailTemplate> | undefined): MailTemplate => ({
  subject: String(t?.subject ?? '').replace(/[\r\n]+/g, ' ').trim(),
  html: String(t?.html ?? ''),
})

export async function getMailSettings(): Promise<MailSettings> {
  const stored = await getContent<Partial<MailSettings>>(MAIL_SETTINGS_KEY).catch(() => null)
  if (!stored) return EMPTY_MAIL_SETTINGS
  return {
    verifyRequired: stored.verifyRequired !== false,
    welcome: cleanTemplate(stored.welcome),
    reset: cleanTemplate(stored.reset),
  }
}

export async function saveMailSettings(input: MailSettings) {
  const next: MailSettings = {
    verifyRequired: input.verifyRequired !== false,
    welcome: cleanTemplate(input.welcome),
    reset: cleanTemplate(input.reset),
  }
  const fault = templateFault(next.welcome) ?? templateFault(next.reset)
  if (fault) throw new Error(fault)
  await setContent(MAIL_SETTINGS_KEY, next)
  return next
}
