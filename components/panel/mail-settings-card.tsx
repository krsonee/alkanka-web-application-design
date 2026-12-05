'use client'

import { useMemo, useState, useTransition } from 'react'
import { Mail, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { mailSettingsAction } from '@/app/panel/members-actions'
import {
  DEFAULT_HTML,
  DEFAULT_SUBJECTS,
  MAIL_TAGS,
  fillMail,
  templateFault,
  type MailKind,
  type MailSettings,
} from '@/lib/mail-settings-shared'

type Msg = { ok: boolean; text: string } | null

const input = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary'
const ghost = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary disabled:opacity-50'

const KINDS: { id: MailKind; label: string; hint: string }[] = [
  { id: 'welcome', label: 'Karşılama / hesap onayı', hint: 'Yeni üye kayıt olunca gider. Butondaki bağlantı hesabı onaylar.' },
  { id: 'reset', label: 'Şifre sıfırlama', hint: '"Şifremi unuttum" ve paneldeki "Şifre linki gönder" ile gider.' },
]

const SAMPLE = { ad: 'kanka123', link: 'https://alkanka.com/ornek-baglanti', sure: 60 }

/** Mail templates and the new-member verification switch, next to the signup gate. */
export function MailSettingsCard({ initial, mailOn }: { initial: MailSettings; mailOn: boolean }) {
  const [form, setForm] = useState<MailSettings>(initial)
  const [kind, setKind] = useState<MailKind>('welcome')
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, start] = useTransition()

  const t = form[kind]
  const fault = templateFault(t)
  const preview = useMemo(() => fillMail(t.html.trim() || DEFAULT_HTML[kind], SAMPLE), [t.html, kind])
  const setT = (patch: Partial<typeof t>) => setForm((f) => ({ ...f, [kind]: { ...f[kind], ...patch } }))

  const save = () =>
    start(async () => {
      const r = await mailSettingsAction(form)
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error })
    })

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4" aria-labelledby="mail-settings-title">
      <h3 id="mail-settings-title" className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Mail className="size-4 text-primary" aria-hidden="true" />
        Mail ayarları
        <span className={cn('ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold', mailOn ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground')}>
          {mailOn ? 'Gönderim açık' : 'Gönderim kurulu değil'}
        </span>
      </h3>

      <label className="flex items-start gap-3 rounded-lg bg-background p-3">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
          checked={form.verifyRequired}
          onChange={(e) => setForm((f) => ({ ...f, verifyRequired: e.target.checked }))}
        />
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">Yeni üyelikte mail onayı zorunlu</span>
          <span className="text-xs leading-relaxed text-muted-foreground">
            Kapalıyken yeni üyeler onay yapmadan hemen giriş yapar ve karşılama maili gitmez. Eski üyeler bu ayardan etkilenmez. Tek bir üyeyi onaydan muaf tutmak için üyenin kartında &quot;Onaylı hesap yap&quot;ı kullan.
          </span>
        </span>
      </label>

      <div role="tablist" aria-label="Mail şablonu" className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            onClick={() => setKind(k.id)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm font-medium',
              kind === k.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground hover:bg-secondary/80',
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-xs leading-relaxed text-muted-foreground">{KINDS.find((k) => k.id === kind)?.hint}</p>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Konu
            <input className={input} value={t.subject} placeholder={DEFAULT_SUBJECTS[kind]} onChange={(e) => setT({ subject: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            HTML kodu (boş bırakırsan hazır şablon gider)
            <textarea
              className={cn(input, 'min-h-72 font-mono text-xs leading-relaxed')}
              spellCheck={false}
              value={t.html}
              placeholder="<html>… {{ad}} … <a href=&quot;{{link}}&quot;>…</a> …</html>"
              onChange={(e) => setT({ html: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ghost} onClick={() => setT({ html: DEFAULT_HTML[kind] })}>
              Hazır şablonu düzenlemek için yükle
            </button>
            {t.html && (
              <button type="button" className={ghost} onClick={() => setT({ html: '', subject: '' })}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Hazır şablona dön
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-1 rounded-lg bg-background p-3 text-xs text-muted-foreground">
            {MAIL_TAGS.map((tag) => (
              <li key={tag.tag}>
                <code className="font-mono text-foreground">{tag.tag}</code> · {tag.hint}
              </li>
            ))}
          </ul>
          {fault && (
            <p role="alert" className="text-xs text-destructive">
              {fault}
            </p>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">Önizleme (örnek üye: {SAMPLE.ad})</p>
          <iframe
            title="Mail önizlemesi"
            sandbox=""
            srcDoc={preview}
            className="h-[30rem] w-full rounded-lg border border-border bg-background"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !!templateFault(form.welcome) || !!templateFault(form.reset)}
          onClick={save}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
        {msg && (
          <p role="status" className={cn('rounded-lg px-3 py-2 text-sm', msg.ok ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive')}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  )
}
