'use client'

import { useState, useTransition } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { BUTTON_TEXT_MAX, type ButtonStyle } from '@/lib/tg-buttons'
import {
  DEFAULT_AFF_TEXT,
  DEFAULT_MENU,
  MENU_LINKS_MAX,
  MENU_PER_ROW_MAX,
  MENU_QUESTION_MAX,
  MENU_TOPICS_MAX,
  inRows,
  menuSponsors,
  menuTopics,
  type MenuLink,
  type SponsorButton,
  type SupportMenu,
} from '@/lib/tg-system-buttons-shared'
import { saveSupportMenuAction } from '@/app/panel/tg-post-actions'
import { StylePicker } from '@/components/panel/tg-button-rows'
import { TgButtonPreview } from '@/components/panel/tg-button-preview'
import { EmojiPicker } from '@/components/panel/emoji-picker'

const input =
  'w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none'
const iconBtn = 'flex size-10 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground disabled:opacity-40'

function PerRow({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-xs text-muted-foreground">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: MENU_PER_ROW_MAX }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={`h-10 min-w-10 rounded-lg border px-2 text-sm font-medium ${
              value === n ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** A button's text with the emoji search next to it; a premium pick becomes the button's premium icon. */
export function ButtonText({
  label,
  value,
  placeholder,
  onChange,
  emoji,
  onEmoji,
}: {
  label: string
  value: string
  placeholder?: string
  onChange: (text: string) => void
  emoji?: string
  onEmoji?: (id: string | undefined) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input aria-label={label} value={value} placeholder={placeholder} maxLength={BUTTON_TEXT_MAX} onChange={(e) => onChange(e.target.value)} className={input} />
        <EmojiPicker
          label={`${label}: emoji ekle`}
          onPick={(e) => onChange(`${value}${value && !value.endsWith(' ') ? ' ' : ''}${e}`.slice(0, BUTTON_TEXT_MAX))}
          onPremium={onEmoji ? (id) => onEmoji(id) : undefined}
        />
      </div>
      {onEmoji && emoji && (
        <span className="inline-flex items-center gap-2 self-start rounded-lg bg-secondary px-2 py-1 text-xs text-foreground">
          {`Premium simge: ${emoji}`}
          <button type="button" aria-label="Premium simgeyi kaldır" onClick={() => onEmoji(undefined)} className="text-muted-foreground hover:text-destructive">
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      )}
    </div>
  )
}

function QuestionField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Soru</span>
        <EmojiPicker label="Soruya emoji ekle" onPick={(e) => onChange(`${value}${e}`.slice(0, MENU_QUESTION_MAX))} />
      </div>
      <textarea aria-label="Soru" value={value} maxLength={MENU_QUESTION_MAX} onChange={(e) => onChange(e.target.value)} className={`${input} min-h-16 leading-relaxed`} />
    </div>
  )
}

/** The support bot's menu after /start: questions, every button, their look, order and extra link buttons. */
export function TgSupportMenu({ initial, sponsors, categories }: { initial: SupportMenu; sponsors: string[]; categories: string[] }) {
  const [menu, setMenu] = useState<SupportMenu>(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(menu) !== saved
  const set = (patch: Partial<SupportMenu>) => setMenu((m) => ({ ...m, ...patch }))

  const save = () =>
    start(async () => {
      const result = await saveSupportMenuAction(menu)
      setNote(result)
      if (result.ok) setSaved(JSON.stringify(menu))
    })

  const siteNames = sponsors.length ? sponsors : ['Sponsor A', 'Sponsor B']
  const topicNames = menuTopics(menu, categories)
  const shownSponsors = menuSponsors(menu, siteNames)
  const links = menu.links ?? []
  const siteRows = [
    ...inRows(shownSponsors.map((s) => ({ text: s.text, style: s.style, emoji: s.emoji })), menu.sponsorPerRow),
    ...(menu.generalHidden ? [] : [[{ text: menu.generalText, style: menu.generalStyle, emoji: menu.generalEmoji }]]),
    ...inRows(links.filter((l) => l.text).map((l) => ({ text: l.text, style: l.style, emoji: l.emoji })), menu.linkPerRow ?? 1),
  ]
  const topicRows = inRows(topicNames.map((text) => ({ text, style: menu.categoryStyle })), menu.categoryPerRow)

  const ordered = [...sponsors].sort((a, b) => {
    const order = menu.sponsorOrder ?? []
    const rank = (n: string) => (order.includes(n) ? order.indexOf(n) : order.length + sponsors.indexOf(n))
    return rank(a) - rank(b)
  })
  const editSponsor = (name: string, patch: Partial<SponsorButton>) =>
    setMenu((m) => {
      const next = { ...(m.sponsorButtons?.[name] ?? {}), ...patch }
      for (const k of Object.keys(next) as (keyof SponsorButton)[]) if (next[k] === undefined || next[k] === '' || next[k] === false) delete next[k]
      const all = { ...(m.sponsorButtons ?? {}) }
      if (Object.keys(next).length) all[name] = next
      else delete all[name]
      return { ...m, sponsorButtons: Object.keys(all).length ? all : undefined }
    })
  const moveSponsor = (name: string, step: -1 | 1) => {
    const list = [...ordered]
    const at = list.indexOf(name)
    const to = at + step
    if (to < 0 || to >= list.length) return
    ;[list[at], list[to]] = [list[to], list[at]]
    set({ sponsorOrder: list })
  }
  const topicDraft = menu.topics ?? (categories.length ? categories : [])
  const setTopics = (topics: string[]) => set({ topics: topics.length ? topics : undefined })
  const moveTopic = (at: number, step: -1 | 1) => {
    const list = [...topicDraft]
    const to = at + step
    if (to < 0 || to >= list.length) return
    ;[list[at], list[to]] = [list[to], list[at]]
    setTopics(list)
  }
  const setLinks = (next: MenuLink[]) => set({ links: next.length ? next : undefined })
  const editLink = (at: number, patch: Partial<MenuLink>) => setLinks(links.map((l, i) => (i === at ? { ...l, ...patch } : l)))
  const moveLink = (at: number, step: -1 | 1) => {
    const list = [...links]
    const to = at + step
    if (to < 0 || to >= list.length) return
    ;[list[at], list[to]] = [list[to], list[at]]
    setLinks(list)
  }

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground text-balance">Destek botunun /start menüsü</h2>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Üye destek botuna /start yazınca gelen menünün tamamı: sorular, her düğmenin yazısı, rengi, emojisi, sırası, satırda kaç düğme
          duracağı ve kendi eklediğin link düğmeleri. Düğmenin yanındaki &quot;Emoji&quot;ye basıp ara (ör. çiçek); normal emoji yazıya
          eklenir, premium emoji düğmenin simgesi olur. Kaydetmeden bota yansımaz.
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">1. adım: site seçimi</h3>
        <QuestionField value={menu.siteQuestion} onChange={(siteQuestion) => set({ siteQuestion })} />
        <StylePicker label="Sponsor düğmelerinin genel rengi" value={menu.sponsorStyle} onChange={(sponsorStyle) => set({ sponsorStyle })} />
        <PerRow label="Bir satırda kaç sponsor düğmesi" value={menu.sponsorPerRow} onChange={(sponsorPerRow) => set({ sponsorPerRow })} />
        {sponsors.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">Sponsor düğmeleri (sıra, yazı, renk, emoji, gizle)</span>
            <ul className="flex flex-col gap-2">
              {ordered.map((name, i) => {
                const own = menu.sponsorButtons?.[name] ?? {}
                return (
                  <li key={name} className={`flex flex-col gap-2 rounded-xl border border-border bg-background p-3 ${own.hidden ? 'opacity-60' : ''}`}>
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{name}</span>
                      <button type="button" aria-label={`${name} yukarı`} disabled={i === 0} onClick={() => moveSponsor(name, -1)} className={iconBtn}>
                        <ArrowUp className="size-4" aria-hidden />
                      </button>
                      <button type="button" aria-label={`${name} aşağı`} disabled={i === ordered.length - 1} onClick={() => moveSponsor(name, 1)} className={iconBtn}>
                        <ArrowDown className="size-4" aria-hidden />
                      </button>
                      <button type="button" aria-pressed={!!own.hidden} onClick={() => editSponsor(name, { hidden: !own.hidden })} className="flex h-10 items-center gap-1 rounded-lg border border-border px-2 text-xs text-muted-foreground hover:text-foreground">
                        {own.hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                        {own.hidden ? 'Gizli' : 'Görünür'}
                      </button>
                    </div>
                    <ButtonText
                      label={`${name} düğmesinin yazısı`}
                      value={own.text ?? ''}
                      placeholder={`Yazı (boşsa: ${name})`}
                      onChange={(text) => editSponsor(name, { text })}
                      emoji={own.emoji}
                      onEmoji={(emoji) => editSponsor(name, { emoji })}
                    />
                    <StylePicker label="Bu düğmenin rengi (boşsa genel sponsor rengi)" value={own.style} onChange={(style) => editSponsor(name, { style })} />
                  </li>
                )
              })}
            </ul>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Bu liste sitenin Sponsorlar bölümündeki açık sponsorlardan ve Telegram Merkezi &rarr; Destek &rarr; Sponsorlar&apos;daki gruplu sponsorlardan kendiliğinden oluşur. Yeni sponsor siteye eklenince burada da çıkar; grubu yoksa talepleri Alkanka yetkili grubuna gider. Kapatılan sponsor listeden düşer.
              Sponsor dışında bir site ya da sayfa için aşağıdaki &quot;Link düğmeleri&quot;ni kullan.
            </p>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">Sponsor listesi boş: bot site sorusunu atlayıp doğrudan konuları sorar.</p>
        )}

        <div className="flex flex-col gap-2 rounded-xl bg-secondary/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Genel düğmesi (sponsorla ilgili olmayan sorular)</span>
            <button type="button" aria-pressed={!!menu.generalHidden} onClick={() => set({ generalHidden: !menu.generalHidden || undefined })} className="flex h-10 items-center gap-1 rounded-lg border border-border px-2 text-xs text-muted-foreground hover:text-foreground">
              {menu.generalHidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              {menu.generalHidden ? 'Gizli' : 'Görünür'}
            </button>
          </div>
          <ButtonText label="Genel düğmesinin yazısı" value={menu.generalText} onChange={(generalText) => set({ generalText })} emoji={menu.generalEmoji} onEmoji={(generalEmoji) => set({ generalEmoji })} />
          <StylePicker label="Genel düğmesinin rengi" value={menu.generalStyle} onChange={(generalStyle) => set({ generalStyle })} />
        </div>

        <div className="flex flex-col gap-2 rounded-xl bg-secondary/40 p-3">
          <span className="text-xs font-medium text-muted-foreground">Affiliate taşıma düğmesi (sadece taşıma açıkken görünür)</span>
          <ButtonText label="Affiliate taşıma düğmesinin yazısı" value={menu.affText ?? ''} placeholder={DEFAULT_AFF_TEXT} onChange={(affText) => set({ affText: affText || undefined })} emoji={menu.affEmoji} onEmoji={(affEmoji) => set({ affEmoji })} />
          <StylePicker label="Rengi" value={menu.affStyle} onChange={(affStyle: ButtonStyle | undefined) => set({ affStyle })} />
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3">
          <span className="text-xs font-medium text-muted-foreground">{`Link düğmeleri (en fazla ${MENU_LINKS_MAX}): menünün altında, basınca adresi açar`}</span>
          {links.length > 0 && (
            <PerRow label="Bir satırda kaç link düğmesi" value={menu.linkPerRow ?? 1} onChange={(linkPerRow) => set({ linkPerRow })} />
          )}
          <ul className="flex flex-col gap-2">
            {links.map((l, i) => (
              <li key={i} className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">{`${i + 1}. link düğmesi`}</span>
                  <button type="button" aria-label="Yukarı" disabled={i === 0} onClick={() => moveLink(i, -1)} className={iconBtn}>
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button type="button" aria-label="Aşağı" disabled={i === links.length - 1} onClick={() => moveLink(i, 1)} className={iconBtn}>
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  <button type="button" aria-label="Link düğmesini sil" onClick={() => setLinks(links.filter((_, j) => j !== i))} className={`${iconBtn} hover:text-destructive`}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
                <ButtonText label={`${i + 1}. link düğmesinin yazısı`} value={l.text} placeholder="Düğme yazısı" onChange={(text) => editLink(i, { text })} emoji={l.emoji} onEmoji={(emoji) => editLink(i, { emoji })} />
                <input aria-label={`${i + 1}. link düğmesinin adresi`} value={l.url} placeholder="https://... ya da https://t.me/..." onChange={(e) => editLink(i, { url: e.target.value })} className={input} inputMode="url" />
                <StylePicker label="Rengi" value={l.style} onChange={(style) => editLink(i, { style })} />
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={links.length >= MENU_LINKS_MAX}
            onClick={() => setLinks([...links, { text: '', url: '' }])}
            className="inline-flex h-10 items-center justify-center gap-1 self-start rounded-xl border border-dashed border-border px-4 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden />
            Link düğmesi ekle
          </button>
          <p className="text-xs leading-relaxed text-muted-foreground">Yazısı ya da geçerli adresi (http, https, tg://) olmayan link düğmesi kaydedilmez.</p>
        </div>

        <span className="text-xs font-medium text-muted-foreground">Önizleme</span>
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{menu.siteQuestion}</p>
        <TgButtonPreview rows={siteRows} />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground">2. adım: konu seçimi</h3>
        <QuestionField value={menu.topicQuestion} onChange={(topicQuestion) => set({ topicQuestion })} />
        <StylePicker label="Konu düğmelerinin rengi" value={menu.categoryStyle} onChange={(categoryStyle) => set({ categoryStyle })} />
        <PerRow label="Bir satırda kaç konu düğmesi" value={menu.categoryPerRow} onChange={(categoryPerRow) => set({ categoryPerRow })} />
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">{`Konu düğmeleri (en fazla ${MENU_TOPICS_MAX})`}</span>
          <ul className="flex flex-col gap-2">
            {topicDraft.map((topic, i) => (
              <li key={i} className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <ButtonText label={`${i + 1}. konu`} value={topic} onChange={(text) => setTopics(topicDraft.map((t, j) => (j === i ? text : t)))} />
                </div>
                <button type="button" aria-label="Yukarı" disabled={i === 0} onClick={() => moveTopic(i, -1)} className={iconBtn}>
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label="Aşağı" disabled={i === topicDraft.length - 1} onClick={() => moveTopic(i, 1)} className={iconBtn}>
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label={`${topic || 'Konuyu'} sil`} onClick={() => setTopics(topicDraft.filter((_, j) => j !== i))} className={`${iconBtn} hover:text-destructive`}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={topicDraft.length >= MENU_TOPICS_MAX}
            onClick={() => setTopics([...topicDraft, 'Yeni konu'])}
            className="inline-flex h-10 items-center justify-center gap-1 self-start rounded-xl border border-dashed border-border px-4 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden />
            Konu ekle
          </button>
          <p className="text-xs leading-relaxed text-muted-foreground">Liste boşsa Destek ayarlarındaki konular kullanılır.</p>
        </div>
        <span className="text-xs font-medium text-muted-foreground">Önizleme</span>
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{`Site: ${siteNames[0]}\n${menu.topicQuestion}`}</p>
        <TgButtonPreview rows={topicRows} />
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background py-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || pending}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:flex-none"
          >
            {pending ? 'Kaydediliyor...' : 'Menüyü kaydet'}
          </button>
          <button
            type="button"
            onClick={() => setMenu(DEFAULT_MENU)}
            className="inline-flex h-11 items-center gap-1 rounded-xl border border-border px-4 text-sm text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-4" aria-hidden />
            Varsayılan
          </button>
        </div>
        {note && (
          <p role="status" className={`text-sm ${note.ok ? 'text-success' : 'text-destructive'}`}>
            {note.message}
          </p>
        )}
      </div>
    </section>
  )
}
