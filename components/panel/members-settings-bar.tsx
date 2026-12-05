'use client'

import { useState, type ReactNode } from 'react'
import { ChevronRight, DoorClosed, DoorOpen, Mail, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SideSheet } from '@/components/panel/side-sheet'
import { RolesCard, SignupCard } from '@/components/panel/access-manager'
import { MailSettingsCard } from '@/components/panel/mail-settings-card'
import type { RoleDef } from '@/lib/kanka-puan'
import type { SignupGate } from '@/lib/signup-gate'
import type { MailSettings } from '@/lib/mail-settings-shared'
import { TR_TZ } from '@/lib/tr-time'

type Pane = 'signup' | 'roles' | 'mail' | null
type Tone = 'on' | 'off' | 'warn'

const TONES: Record<Tone, string> = {
  on: 'bg-primary/15 text-primary',
  off: 'bg-secondary text-muted-foreground',
  warn: 'bg-destructive/15 text-destructive',
}

function Tile({ icon, title, status, tone, detail, onOpen }: { icon: ReactNode; title: string; status: string; tone: Tone; detail: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-secondary/40 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-primary">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">{title}</span>
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none', TONES[tone])}>{status}</span>
        </span>
        <span className="truncate text-xs text-muted-foreground">{detail}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  )
}

const clock = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { timeZone: TR_TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

function signupLine(gate: SignupGate) {
  if (gate.closed) return 'Yeni kayıt alınmıyor'
  const parts: string[] = []
  if (gate.openUntil) parts.push(`${clock(gate.openUntil)} kadar`)
  if (gate.slots) parts.push(`${gate.used}/${gate.slots} kayıt`)
  return parts.length ? parts.join(' · ') : 'Süresiz açık'
}

/** Members' settings as one compact row; each tile opens its full editor in a side pane so the member list starts near the top. */
export function MembersSettingsBar({
  gate,
  roles,
  canRoles,
  mail,
  mailOn,
}: {
  gate: SignupGate
  roles: RoleDef[]
  canRoles: boolean
  mail: MailSettings
  mailOn: boolean
}) {
  const [pane, setPane] = useState<Pane>(null)
  const close = () => setPane(null)
  const roleNames = roles.map((r) => r.name).join(', ')

  return (
    <>
      <div className="grid gap-3 md:grid-cols-3" role="group" aria-label="Üye ayarları">
        <Tile
          icon={gate.closed ? <DoorClosed className="size-4" aria-hidden="true" /> : <DoorOpen className="size-4" aria-hidden="true" />}
          title="Yeni üyelik"
          status={gate.closed ? 'Kapalı' : 'Açık'}
          tone={gate.closed ? 'warn' : 'on'}
          detail={signupLine(gate)}
          onOpen={() => setPane('signup')}
        />
        <Tile
          icon={<ShieldCheck className="size-4" aria-hidden="true" />}
          title="Roller ve özel yetkiler"
          status={`${roles.length} rol`}
          tone={roles.length ? 'on' : 'off'}
          detail={roleNames || 'Henüz rol yok'}
          onOpen={() => setPane('roles')}
        />
        <Tile
          icon={<Mail className="size-4" aria-hidden="true" />}
          title="Mail ayarları"
          status={mailOn ? 'Gönderim açık' : 'Kurulu değil'}
          tone={mailOn ? 'on' : 'off'}
          detail={mail.verifyRequired ? 'Yeni üyede mail onayı zorunlu' : 'Mail onayı kapalı'}
          onOpen={() => setPane('mail')}
        />
      </div>

      {pane === 'signup' && (
        <SideSheet eyebrow="Üyeler" title="Yeni üyelik" onClose={close}>
          <SignupCard gate={gate} />
        </SideSheet>
      )}
      {pane === 'roles' && (
        <SideSheet eyebrow="Üyeler" title="Roller ve özel yetkiler" size="lg" onClose={close}>
          <RolesCard roles={roles} canRoles={canRoles} />
        </SideSheet>
      )}
      {pane === 'mail' && (
        <SideSheet eyebrow="Üyeler" title="Mail ayarları" size="xl" onClose={close}>
          <MailSettingsCard initial={mail} mailOn={mailOn} />
        </SideSheet>
      )}
    </>
  )
}
