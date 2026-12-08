'use client'

import { useEffect, useState } from 'react'
import { Card, btn, input, useAction } from '@/components/panel/tg-hub-ui'
import { loadGroupCommands, saveGroupCommands } from '@/app/panel/tg-command-actions'
import { COMMAND_EXTRA_MAX, GROUP_COMMANDS, cleanCommandName, type CommandSettings, type CommandSpec } from '@/lib/tg-commands-shared'

const GROUPS: CommandSpec['group'][] = ['Üye komutları', 'Ceza', 'Ceza kaldırma', 'Temizlik', 'Grup']

/** Every command the guard bot answers in the group: switch each on/off and give it extra names. */
export function TgCommandsPanel() {
  const [settings, setSettings] = useState<CommandSettings | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const a = useAction()

  useEffect(() => {
    let live = true
    loadGroupCommands().then((s) => live && setSettings(s))
    return () => {
      live = false
    }
  }, [])

  if (!settings) return <p className="text-sm text-muted-foreground">Komutlar yükleniyor…</p>

  const of = (spec: CommandSpec) => settings[spec.id] ?? { on: true, extra: [] }
  const patch = (spec: CommandSpec, next: Partial<{ on: boolean; extra: string[] }>) =>
    setSettings({ ...settings, [spec.id]: { ...of(spec), ...next } })

  const addName = (spec: CommandSpec) => {
    const name = cleanCommandName(drafts[spec.id] ?? '')
    if (!name) return
    const used = GROUP_COMMANDS.some((c) => c.names.includes(name) || (settings[c.id]?.extra ?? []).includes(name))
    if (used || of(spec).extra.length >= COMMAND_EXTRA_MAX) return
    patch(spec, { extra: [...of(spec).extra, name] })
    setDrafts({ ...drafts, [spec.id]: '' })
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        title="Grupta çalışan bot komutları"
        hint="Bekçi botu korunan gruplarda bu komutları dinler. Yönetici komutları sadece grup yöneticilerinde çalışır; üye yazarsa mesaj sessizce silinir. Komut mesajı her zaman silinir. Kapattığın komuta bot cevap vermez. Her komuta en fazla 5 ek ad verebilirsin (a-z, 0-9, _)."
      >
        {GROUPS.map((group) => (
          <div key={group} className="flex flex-col gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</h4>
            <ul className="flex flex-col gap-2">
              {GROUP_COMMANDS.filter((c) => c.group === group).map((spec) => {
                const s = of(spec)
                return (
                  <li key={spec.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[...spec.names, ...s.extra].map((n) => (
                          <code key={n} className="rounded bg-secondary px-1.5 py-0.5 text-xs text-foreground">
                            /{n}
                          </code>
                        ))}
                        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                          {spec.who === 'herkes' ? 'Herkes' : 'Sadece yönetici'}
                        </span>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-foreground">
                        <input type="checkbox" className="size-4 accent-primary" checked={s.on} onChange={(e) => patch(spec, { on: e.target.checked })} />
                        {s.on ? 'Açık' : 'Kapalı'}
                      </label>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground">{spec.what}</p>
                    <p className="text-xs text-muted-foreground">Kullanım: {spec.usage}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {s.extra.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => patch(spec, { extra: s.extra.filter((x) => x !== n) })}
                          className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                          aria-label={`/${n} adını kaldır`}
                        >
                          /{n} ×
                        </button>
                      ))}
                      {s.extra.length < COMMAND_EXTRA_MAX && (
                        <span className="flex items-center gap-2">
                          <input
                            className={`${input} h-8 w-40`}
                            placeholder="Ek ad, ör. yasakla"
                            aria-label={`${spec.names[0]} komutuna ek ad`}
                            value={drafts[spec.id] ?? ''}
                            onChange={(e) => setDrafts({ ...drafts, [spec.id]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                                e.preventDefault()
                                addName(spec)
                              }
                            }}
                          />
                          <button type="button" className="text-xs font-medium text-primary" onClick={() => addName(spec)}>
                            Ad ekle
                          </button>
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </Card>
      <Card
        title="Paylaşım ve destek botu komutları"
        hint="Bunlar Bekçi'den ayrı botlarda çalışır, burada açılıp kapanmaz."
      >
        <ul className="flex flex-col gap-1.5 text-sm text-foreground">
          <li><code className="text-xs">/paylas</code> · Sponsor destek grubunda bir postu yanıtlayıp yazılır, Post Paylaşım botu o postu kanallara atar. Sponsorun kendi botunun postu da böyle paylaşılır.</li>
          <li><code className="text-xs">/sponsor Ad</code> · Yetkili grubunda, grubu o sponsora bağlar.</li>
          <li><code className="text-xs">/start</code> · Destek botunun menüsünü açar (özelden).</li>
          <li><code className="text-xs">/sifre</code> · Destek botunda şifre yenileme bağlantısı ister (özelden).</li>
        </ul>
      </Card>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={a.pending} onClick={() => a.run(() => saveGroupCommands(settings))}>
          {a.pending ? 'Kaydediliyor…' : 'Komutları kaydet'}
        </button>
        {a.note}
      </div>
    </div>
  )
}
