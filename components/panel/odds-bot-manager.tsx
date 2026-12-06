'use client'

import { useActionState, useState, useTransition, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, ExternalLink, FlaskConical, Link2, ListChecks, Loader2, Plug, Radio, Tag, Trash2, Trophy } from 'lucide-react'
import {
  addOddsSourceAction,
  bulkOddsAction,
  connectOddsWebhookAction,
  deleteOddsSourceAction,
  disconnectOddsWebhookAction,
  ingestManualAction,
  previewOddsAction,
  saveOddsBotAction,
  searchOddsAction,
  toggleOddsSourceAction,
  updateOddsSourceSponsorLinkAction,
  updateOddsSourceTagAction,
  updateOddsSourceTextAction,
} from '@/app/panel/odds-bot-actions'
import { saveSharedRulesAction } from '@/app/panel/telegram-actions'
import type { ReplaceRule } from '@/lib/text-replace'
import { SharedRulesCard, SourceTextEditor, SourceTextFields } from './source-text-fields'
import { OddsQueueCard, RuleEditor, RuleFields } from './odds-source-rule'
import type { LinkChoice } from './tg-button-rows'
import { SubTabs } from './tg-hub-ui'
import type { ActionState } from '@/app/panel/actions'
import type { MirrorBot } from '@/lib/telegram-mirror'
import { ODDS_MAX, ODDS_PAGE, ODDS_TAG_OPTIONS, ODD_RESULT_LABELS, fillMinutes, oddsTagText, type OddsTag, type OddsBotConfig, type OddsBotStatus, type OddsPage, type OddsPreview, type OddsQueueItem, type OddsSource } from '@/lib/special-odds-shared'
import { cn } from '@/lib/utils'

const input = 'w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none'
const label = 'flex flex-col gap-1.5 text-sm font-medium text-foreground'
const hint = 'text-xs font-normal leading-relaxed text-muted-foreground'
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60'
const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary disabled:opacity-60'

function Status({ state }: { state: ActionState }) {
  if (!state.message) return null
  return (
    <p role="status" className={cn('text-sm leading-relaxed', state.ok ? 'text-primary' : 'text-destructive')}>
      {state.message}
    </p>
  )
}

function Card({ icon, id, title, desc, children }: { icon: React.ReactNode; id: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">{icon}</span>
        <div className="flex flex-col gap-1">
          <h2 id={id} className="text-base font-semibold text-foreground">{title}</h2>
          <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{desc}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function Flow() {
  const steps = [
    'Kaynak kanallar (site kanalları)',
    'Bot okur; kaynağın kuralına uymayan postu atlar',
    'Oran postunda linkleri bizim linkle, kampanya postunda sponsor linkiyle değiştirir; görseli, videoyu ve albümü taşır',
    'Oranı özel oran kanalımıza paylaşır ve sitede listeler; kampanya ve bonus postunu ana kanalımıza paylaşır',
    '“Limit doldu” / sonuç postu gelince günceller',
  ]
  return (
    <ol className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground md:flex-row md:flex-wrap md:items-center md:gap-x-3">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  )
}

function SetupCard({ config, bots, status }: { config: OddsBotConfig; bots: MirrorBot[]; status: OddsBotStatus }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveOddsBotAction, {})
  const [hookState, hookAction, hookPending] = useActionState<ActionState>(connectOddsWebhookAction, {})
  const [offState, offAction, offPending] = useActionState<ActionState>(disconnectOddsWebhookAction, {})
  const live = Boolean(status.webhookUrl) && !status.lastError
  const blockers = [
    status.channelError,
    status.mainChannelError,
    status.publishError
      ? `Son post kanala gönderilemedi (${new Date(status.publishError.at).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}): ${status.publishError.message}`
      : null,
    status.activeSources === 0 ? 'Aktif kaynak kanal yok. Aşağıdan en az bir site kanalı eklemeden bot oran yakalayamaz.' : null,
  ].filter((text): text is string => Boolean(text))
  return (
    <Card icon={<Plug className="size-4" aria-hidden="true" />} id="ob-setup" title="1. Bot ve kanalımız" desc="Botu bizim özel oran kanalımıza yönetici olarak ekle. Aynı botu tüm kaynak site kanallarına da üye/yönetici olarak eklemen gerekecek.">
      <form action={action} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className={label}>
            Özel oran botu
            <select name="botId" defaultValue={config.botId ?? ''} className={input}>
              <option value="">Bot seç</option>
              {bots.map((b) => (
                <option key={b.id} value={b.id}>@{b.username}</option>
              ))}
            </select>
            <span className={hint}>Canlı sohbet botundan farklı bir bot olmalı. Bot yoksa “Bot ekle & aktarım” sekmesinden ekle.</span>
          </label>
          <label className={label}>
            Bizim özel oran kanalımız
            <input name="channel" defaultValue={config.channelUsername ? `@${config.channelUsername}` : config.channelId} placeholder="@alkankaoran" className={input} />
            <span className={hint}>{config.channelTitle ? `Bağlı: ${config.channelTitle}` : 'Henüz bağlanmadı.'} Buraya sadece oranı okunan postlar gider.</span>
          </label>
        </div>
        <p className="rounded-xl border border-border bg-background/50 p-3 text-sm leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Kampanya ve bonus postları: </span>
          {status.mainChannel
            ? `oranı olmayan postlar özel oran kanalına değil ana kanalımıza (${status.mainChannel}) gider. Bot o kanalda da yönetici olmalı ve “Mesaj gönder” yetkisi açık olmalı.`
            : 'ana kanal kayıtlı değil. Telegram bölümünde Duyuru kanalını kaydedene kadar oranı olmayan postlar hiçbir kanala gitmez, “Bekleyen ve atlanan postlar” kutusunda bekler.'}{' '}
          Bu postların linki ve butonu, kaynağın “Sponsor linki” alanına yazdığın adrese gider.
        </p>
        <label className={label}>
          Post altına eklenecek metin
          <input name="footer" defaultValue={config.footer} maxLength={300} className={input} />
        </label>
        <label className={label}>
          Görseli, videosu ya da albümü alınamayan post
          <select name="mediaFallback" defaultValue={config.mediaFallback} className={input}>
            <option value="text">Yazıyla paylaşılsın</option>
            <option value="hold">Beklesin, ben karar vereyim</option>
          </select>
          <span className={hint}>
            Bot kaynak postun fotoğrafını, videosunu, GIF'ini ve albümünü taşır. Dosya alınamazsa (çok büyük video, silinmiş post) burada seçtiğin olur.
            Bekleyen postlar aşağıdaki “Bekleyen ve atlanan postlar” kutusuna düşer.
          </span>
        </label>
        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">Tanıma kelimeleri ve otomatik mesajlar</summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className={label}>“Limit doldu” kelimeleri<input name="filledWords" defaultValue={config.filledWords} className={input} /><span className={hint}>Virgülle ayır.</span></label>
            <label className={label}>Kazandı kelimeleri<input name="wonWords" defaultValue={config.wonWords} className={input} /></label>
            <label className={label}>Kaybetti kelimeleri<input name="lostWords" defaultValue={config.lostWords} className={input} /></label>
            <label className={label}>İade kelimeleri<input name="voidWords" defaultValue={config.voidWords} className={input} /></label>
            <label className={label}>
              Otomatik kapanma (dakika)
              <input name="expireMinutes" type="number" min={5} max={720} defaultValue={config.expireMinutes} className={input} />
              <span className={hint}>“Doldu” postu gelmezse oran bu süre sonunda kapanır.</span>
            </label>
            <label className={label}>Doldu mesajı (kanala yanıt)<input name="filledText" defaultValue={config.filledText} className={input} /></label>
            <label className={label}>Kazandı mesajı<input name="wonText" defaultValue={config.wonText} className={input} /></label>
            <label className={label}>Kaybetti mesajı<input name="lostText" defaultValue={config.lostText} className={input} /></label>
            <label className="flex items-center gap-2 text-sm text-foreground md:col-span-2">
              <input type="checkbox" name="postResults" defaultChecked={config.postResults} className="size-4 accent-primary" />
              Sonuçları kanalımızda orijinal posta yanıt olarak paylaş
            </label>
            <p className={cn(hint, 'md:col-span-2')}>
              Bu kelimeler tek başına bir oranı kapatmaz. Bot bir sonucu ancak kaynak post o oranın postuna cevap olarak atıldıysa, oranın kendi postu
              düzenlendiyse, postta o oranın takımlarından biri geçiyorsa ya da post “Kazandı” gibi yalın bir notsa işler. İçinde “kazanan” ya da onay
              işareti geçen kampanya postu hiçbir oranı etkilemez. Mesajın altına hangi oran olduğu (site, maç, oran) kendiliğinden yazılır.
            </p>
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <input type="checkbox" name="enabled" defaultChecked={config.enabled} className="size-4 accent-primary" />
            Kanala paylaşım açık
          </label>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Kaydet
          </button>
        </div>
        <Status state={state} />
      </form>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={cn('size-2.5 rounded-full', live ? 'bg-live' : 'bg-destructive')} aria-hidden="true" />
          <span className="font-semibold text-foreground">{live ? 'Anlık bağlantı açık' : 'Anlık bağlantı kapalı'}</span>
          <span className="text-muted-foreground">
            · Bugün {status.todayTotal} oran
            {status.lastUpdateAt ? ` · Son sinyal ${new Date(status.lastUpdateAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })}` : ''}
            {status.pending ? ` · ${status.pending} bekleyen sinyal` : ''}
            {status.held ? ` · ${status.held} post medya bekliyor` : ''}
          </span>
        </div>
        {status.lastError && <p className="text-xs text-destructive">{status.lastError}</p>}
        {blockers.length > 0 && (
          <ul role="alert" className="flex flex-col gap-1.5 rounded-lg bg-destructive/10 p-3 text-sm leading-relaxed text-destructive">
            {blockers.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
        <p className={hint}>Oranlar 15 dakikada dolduğu için anlık bağlantı (webhook) şart. Kapalıyken bot sadece cron çalıştıkça kontrol edilir.</p>
        <div className="flex flex-wrap gap-2">
          <form action={hookAction}>
            <button type="submit" disabled={hookPending || !config.botId} className={primaryBtn}>
              {hookPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {live ? 'Yeniden bağla' : 'Anlık bağlantıyı aç'}
            </button>
          </form>
          {status.webhookUrl && (
            <form action={offAction}>
              <button type="submit" disabled={offPending} className={ghostBtn}>Kapat</button>
            </form>
          )}
        </div>
        <Status state={hookState} />
        <Status state={offState} />
      </div>
    </Card>
  )
}

export function TagBadge({ tag, text }: { tag: OddsTag; text: string }) {
  if (tag === 'none' || !text) return <span className="shrink-0 rounded-md border border-dashed border-border px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">Etiket yok</span>
  return (
    <span
      className={cn(
        'shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide',
        tag === 'sponsor' ? 'bg-primary/15 text-primary' : 'bg-accent/15 text-accent',
      )}
    >
      {text}
    </span>
  )
}

function TagFields({ tag = 'sponsor', tagText = '' }: { tag?: OddsTag; tagText?: string }) {
  const [current, setCurrent] = useState<OddsTag>(tag)
  const preset = ODDS_TAG_OPTIONS.find((o) => o.value === current)!
  return (
    <>
      <label className={label}>
        Paylaşım etiketi
        <select name="tag" value={current} onChange={(e) => setCurrent(e.target.value as OddsTag)} className={input}>
          {ODDS_TAG_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <span className={hint}>Postun en üstünde ve sitedeki oran kartında görünür.</span>
      </label>
      <label className={label}>
        Etiket yazısı (isteğe bağlı)
        <input name="tagText" defaultValue={tagText} maxLength={60} disabled={current === 'none'} placeholder={preset.defaultText || 'Etiket kapalı'} className={cn(input, 'disabled:opacity-50')} />
        <span className={hint}>{current === 'none' ? 'Bu kaynağın postlarında etiket olmaz.' : `Boş bırakırsan “${preset.defaultText}” yazar.`}</span>
      </label>
    </>
  )
}

function TagEditor({ source }: { source: OddsSource }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateOddsSourceTagAction, {})
  return (
    <details className="w-full rounded-xl border border-border bg-background/50">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-semibold text-foreground">
        <Tag className="size-3.5" aria-hidden="true" />
        Etiketi düzenle
        <span className="font-normal text-muted-foreground">· {oddsTagText(source.tag, source.tagText) || 'etiket yok'}</span>
      </summary>
      <form action={action} className="grid gap-3 border-t border-border p-3 md:grid-cols-2">
        <input type="hidden" name="id" value={source.id} />
        <TagFields tag={source.tag} tagText={source.tagText} />
        <div className="flex items-center gap-3 md:col-span-2">
          <button disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
            {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}Kaydet
          </button>
          <Status state={state} />
        </div>
      </form>
    </details>
  )
}

function SponsorLinkEditor({ source }: { source: OddsSource }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateOddsSourceSponsorLinkAction, {})
  const fieldId = `sponsor-link-${source.id}`
  return (
    <details open={!source.sponsorLink && !source.sponsorLinkAuto} className="w-full rounded-xl border border-border bg-background/50">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-semibold text-foreground">
        <ExternalLink className="size-3.5" aria-hidden="true" />
        Sponsor linki
        {source.sponsorLink ? (
          <span className="min-w-0 truncate font-normal text-muted-foreground">· {source.sponsorLink}</span>
        ) : source.sponsorLinkAuto ? (
          <span className="min-w-0 truncate font-normal text-muted-foreground">· Sponsorlar listesinden: {source.sponsorLinkAuto}</span>
        ) : (
          <span className="font-normal text-destructive">· girilmedi, kampanya postları bekler</span>
        )}
      </summary>
      <form action={action} className="flex flex-col gap-2 border-t border-border p-3">
        <input type="hidden" name="id" value={source.id} />
        <label htmlFor={fieldId} className="text-xs font-semibold text-foreground">
          {source.siteName} sitesine giden link
        </label>
        <input
          id={fieldId}
          name="sponsorLink"
          type="url"
          defaultValue={source.sponsorLink}
          placeholder={source.sponsorLinkAuto || 'https://...'}
          className={input}
        />
        <p className={hint}>
          Bu kaynağın kampanya ve bonus postları (oranı olmayan postlar) ana kanala bu linkle gider: postun altına “{source.siteName} giriş” butonu konur, yazıdaki
          linkler de buraya çevrilir.{' '}
          {source.sponsorLinkAuto
            ? `Boş bırakırsan Sponsorlar listesindeki ${source.siteName} linki kullanılır (${source.sponsorLinkAuto}); sponsorun adresi orada değişince postlar da yeni adrese gider.`
            : `Boşken, ${source.siteName} aynı adla Sponsorlar listesinde de yoksa bu postlar paylaşılmaz, aşağıdaki “Bekleyen ve atlanan postlar” kutusunda bekler.`}{' '}
          Oran postları bundan etkilenmez.
        </p>
        <div className="flex items-center gap-3">
          <button disabled={pending} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
            {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}Kaydet
          </button>
          <Status state={state} />
        </div>
      </form>
    </details>
  )
}

function SourcesCard({ sources, links, sharedRules }: { sources: OddsSource[]; links: LinkChoice[]; sharedRules: ReplaceRule[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addOddsSourceAction, {})
  return (
    <Card icon={<Link2 className="size-4" aria-hidden="true" />} id="ob-sources" title="2. Kaynak site kanalları" desc="Her kanal bir siteye bağlanır. Bot oran postlarındaki linkleri buradaki site linkiyle, kampanya ve bonus postlarındaki linkleri sponsor linkiyle değiştirir. Hangi postların paylaşılacağını ve altına hangi butonların ekleneceğini kaynak kaynak sen seçersin.">
      <form action={action} className="grid gap-3 md:grid-cols-2">
        <label className={label}>Kaynak kanal<input name="chat" required placeholder="@siteozeloran" className={input} /></label>
        <label className={label}>Site adı<input name="siteName" required maxLength={40} placeholder="Örn. NovaBet" className={input} /></label>
        <label className={label}>
          Bizim site linkimiz
          <input name="siteLink" required type="url" placeholder="https://..." className={input} />
          <span className={hint}>Oran postlarındaki linkler buna çevrilir.</span>
        </label>
        <label className={label}>
          Sponsor linki
          <input name="sponsorLink" type="url" placeholder="https://..." className={input} />
          <span className={hint}>Sponsorun kendi sitesine giden link. Kampanya ve bonus postları ana kanala bu linkle gider; boşsa o postlar bekler.</span>
        </label>
        <label className={label}>Logo adresi (isteğe bağlı)<input name="siteLogo" placeholder="https://.../logo.png" className={input} /></label>
        <TagFields />
        <RuleFields links={links} />
        <div className="flex flex-col gap-3 md:col-span-2">
          <SourceTextFields footerPlaceholder="Boş bırakılırsa genel alt yazı kullanılır" mode="odds" shared={sharedRules} />
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <button type="submit" disabled={pending} className={cn(primaryBtn, 'self-start')}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Kaynak ekle
          </button>
          <Status state={state} />
        </div>
      </form>
      {sources.length ? (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
              <span className={cn('size-2.5 shrink-0 rounded-full', s.active ? 'bg-live' : 'bg-muted-foreground')} aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{s.siteName} <span className="font-normal text-muted-foreground">· {s.title}</span></span>
                  <TagBadge tag={s.tag} text={oddsTagText(s.tag, s.tagText)} />
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {s.total} oran · {s.lastAt ? `son post ${new Date(s.lastAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })}` : 'henüz post yok'}
                </span>
                {s.webError && <span className="text-xs text-destructive">Okunamıyor: {s.webError}</span>}
              </div>
              <form action={toggleOddsSourceAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="active" value={s.active ? '0' : '1'} />
                <button type="submit" className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary">{s.active ? 'Durdur' : 'Başlat'}</button>
              </form>
              <form action={deleteOddsSourceAction}>
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" aria-label={`${s.siteName} kaynağını sil`} className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </form>
              <SponsorLinkEditor source={s} />
              <TagEditor source={s} />
              <RuleEditor source={s} links={links} />
              <SourceTextEditor
                id={s.id}
                linkName="siteLink"
                link={s.siteLink}
                replacements={s.replacements}
                footer={s.footer}
                footerPlaceholder="Boş bırakılırsa genel alt yazı kullanılır"
                action={updateOddsSourceTextAction}
                mode="odds"
                shared={sharedRules}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Henüz kaynak kanal yok.</p>
      )}
    </Card>
  )
}

const KIND_LABEL: Record<OddsPreview['kind'], string> = {
  odds: 'Yeni özel oran',
  filled: 'Limit doldu postu',
  won: 'Kazandı postu',
  lost: 'Kaybetti postu',
  void: 'İade postu',
  ignore: 'Oran postu değil',
}

function TestCard({ sources }: { sources: OddsSource[] }) {
  const [text, setText] = useState('')
  const [sourceId, setSourceId] = useState<number | null>(sources[0]?.id ?? null)
  const [preview, setPreview] = useState<OddsPreview | { error: string } | null>(null)
  const [testing, startTest] = useTransition()
  const [state, action, pending] = useActionState<ActionState, FormData>(ingestManualAction, {})
  return (
    <Card icon={<FlaskConical className="size-4" aria-hidden="true" />} id="ob-test" title="3. Test et / elle ekle" desc="Kaynak kanaldan bir post yapıştır. Önce botun onu nasıl anladığını gör, istersen bot gibi işle. Botlar kurulmadan önce de sistemi böyle kullanabilirsin.">
      <form action={action} className="flex flex-col gap-3">
        <label className={label}>
          Kaynak
          <select name="sourceId" value={sourceId ?? ''} onChange={(e) => setSourceId(Number(e.target.value) || null)} className={input}>
            {sources.length ? sources.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>) : <option value="">Önce kaynak ekle</option>}
          </select>
        </label>
        <label className={label}>
          Post metni
          <textarea name="text" value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder={'Örn.\nGalatasaray - Fenerbahçe\nMaçta 2.5 üst 1.85 → 3.60\nMaks. 500 TL'} className={input} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testing || text.trim().length < 5}
            onClick={() => startTest(async () => setPreview(await previewOddsAction(text, sourceId)))}
            className={ghostBtn}
          >
            {testing && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Önizle
          </button>
          <button type="submit" disabled={pending || !sourceId || text.trim().length < 10} className={primaryBtn}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Bot gibi işle
          </button>
        </div>
        <Status state={state} />
      </form>
      {preview && ('error' in preview ? (
        <p className="text-sm text-destructive">{preview.error}</p>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 text-sm">
          <p className="font-semibold text-foreground">Algılanan: <span className="text-primary">{KIND_LABEL[preview.kind]}</span></p>
          {preview.verdict && (
            <p className={cn('font-semibold', preview.verdict === 'send' ? 'text-live' : 'text-destructive')}>
              {preview.verdict === 'send' ? 'Bu kaynağın kuralına göre paylaşılır' : 'Bu kaynağın kuralına göre paylaşılmaz'}
              {preview.reason ? <span className="font-normal text-muted-foreground"> · {preview.reason}</span> : null}
            </p>
          )}
          {preview.odds.length > 0 && (
            <ul className="flex flex-col gap-1 text-muted-foreground">
              {preview.odds.map((o, i) => (
                <li key={i}>{o.match} · {o.market || 'market yok'} · {o.oldOdd ? `${o.oldOdd.toFixed(2)} → ` : ''}<b className="text-foreground">{o.newOdd.toFixed(2)}</b></li>
              ))}
            </ul>
          )}
          {preview.rewritten && <pre className="whitespace-pre-wrap rounded-lg bg-card p-3 font-sans text-xs leading-relaxed text-foreground">{preview.rewritten}</pre>}
        </div>
      ))}
    </Card>
  )
}

const STATUS_LABEL = { open: 'Açık', filled: 'Doldu', expired: 'Kapandı' } as const

function OddsListCard({ initial }: { initial: OddsPage }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(bulkOddsAction, {})
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const [size, setSize] = useState(ODDS_PAGE)
  // Every change made in the panel re-renders the page with a fresh first page; a new version makes a searched or longer list ask again.
  const [seen, setSeen] = useState(initial)
  const [version, setVersion] = useState(0)
  if (seen !== initial) {
    setSeen(initial)
    setVersion((v) => v + 1)
  }
  // The plain first page comes with the panel itself; only a search, the filter or a longer list is asked for.
  const first = !q && !onlyPending && size === ODDS_PAGE
  const found = useSWR(first ? null : ['odds-admin', version, q, onlyPending, size], () => searchOddsAction({ q, pending: onlyPending }, size), {
    revalidateOnFocus: false,
    keepPreviousData: true,
  })
  const data = first ? initial : (found.data ?? initial)
  const loading = !first && found.isValidating
  const error = !first && Boolean(found.error)
  const list = data.rows
  const hasMore = data.hasMore
  const filtered = Boolean(q) || onlyPending

  const search = (e: FormEvent) => {
    e.preventDefault()
    setQ(draft.trim())
    setSize(ODDS_PAGE)
  }
  const clear = () => {
    setDraft('')
    setQ('')
    setSize(ODDS_PAGE)
  }
  const buttons: { action: string; text: string; tone?: string }[] = [
    { action: 'won', text: 'Kazandı', tone: 'text-live' },
    { action: 'lost', text: 'Kaybetti', tone: 'text-destructive' },
    { action: 'void', text: 'İade' },
    { action: 'filled', text: 'Doldu yap' },
    { action: 'open', text: 'Yeniden aç' },
    { action: 'clear', text: 'Sonucu sil' },
    { action: 'delete', text: 'Sil', tone: 'text-destructive' },
  ]
  return (
    <Card icon={<ListChecks className="size-4" aria-hidden="true" />} id="ob-list" title="4. Oranlar ve sonuçlar" desc="Bot sonuç postu atmazsa buradan toplu işaretle: kutuları seç, sonra Kazandı/Kaybetti'ye bas.">
      <form onSubmit={search} role="search" className="flex flex-wrap items-end gap-2">
        <label className={cn(label, 'min-w-0 flex-1 basis-56')}>
          Oranlarda ara
          <input type="search" className={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} placeholder="Maç, site, lig ya da market" />
        </label>
        <button type="submit" className={ghostBtn}>
          Ara
        </button>
        {q && (
          <button type="button" className={ghostBtn} onClick={clear}>
            Temizle
          </button>
        )}
      </form>
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={onlyPending}
          onChange={(e) => {
            setOnlyPending(e.target.checked)
            setSize(ODDS_PAGE)
          }}
          className="size-4 accent-primary"
        />
        Sadece sonuç bekleyenler
      </label>
      <form action={action} className="flex flex-col gap-3">
        <div className="sticky top-0 z-10 flex flex-wrap gap-2 bg-card py-1">
          {buttons.map((b) => (
            <button key={b.action} type="submit" name="action" value={b.action} disabled={pending} className={cn('rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary disabled:opacity-60', b.tone ?? 'text-foreground')}>
              {b.text}
            </button>
          ))}
        </div>
        <Status state={state} />
        {list.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {list.map((o) => {
              const mins = fillMinutes(o)
              return (
                <li key={o.id}>
                  <label className="flex cursor-pointer items-start gap-3 p-3 hover:bg-secondary/50">
                    <input type="checkbox" name="ids" value={o.id} className="mt-1 size-4 shrink-0 accent-primary" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold text-foreground">{o.match}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {o.siteName} · {o.market || '—'} · {o.newOdd ? o.newOdd.toFixed(2) : '—'} ·{' '}
                        {new Date(o.openedAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })}
                        {mins ? ` · ${mins} dk'da doldu` : ''}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 text-xs font-semibold">
                      <span className={o.status === 'open' ? 'text-live' : 'text-muted-foreground'}>{STATUS_LABEL[o.status]}</span>
                      {o.result && (
                        <span className={cn('flex items-center gap-1', o.result === 'won' ? 'text-live' : o.result === 'lost' ? 'text-destructive' : 'text-muted-foreground')}>
                          {o.result === 'won' && <Check className="size-3" aria-hidden="true" />}
                          {ODD_RESULT_LABELS[o.result]}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{filtered ? 'Aramaya uyan oran yok.' : 'Gösterilecek oran yok.'}</p>
        )}
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Liste yenilenemedi. Sayfayı yenileyip tekrar dene.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-muted-foreground">
          {loading ? 'Yükleniyor…' : `${list.length} oran gösteriliyor`}
        </p>
        {hasMore && size < ODDS_MAX ? (
          <button type="button" className={ghostBtn} disabled={loading} onClick={() => setSize((s) => Math.min(s + ODDS_PAGE, ODDS_MAX))}>
            Daha fazla göster
          </button>
        ) : hasMore ? (
          <p className="text-xs text-muted-foreground">En yeni {ODDS_MAX} oran listelendi. Daha eskisi için arama yap.</p>
        ) : null}
      </div>
    </Card>
  )
}

export function OddsBotManager(props: {
  config: OddsBotConfig
  status: OddsBotStatus
  bots: MirrorBot[]
  sources: OddsSource[]
  odds: OddsPage
  queue?: OddsQueueItem[]
  links?: LinkChoice[]
  sharedRules?: ReplaceRule[]
}) {
  const [view, setView] = useState<OddsView>(props.config.botId ? 'sources' : 'setup')
  const queued = props.queue?.length ?? 0
  const views: { id: OddsView; label: string; hint: string; badge?: string }[] = [
    { id: 'setup', label: 'Kurulum', hint: 'Hangi bot, hangi kanalımız, bağlantı durumu.' },
    { id: 'sources', label: 'Kaynaklar', hint: 'Kaynak site kanalları, linkleri, paylaşım kuralları ve ortak değiştirme kuralları.', badge: props.sources.length ? String(props.sources.length) : undefined },
    { id: 'queue', label: 'Kuyruk & test', hint: 'Bekleyen ya da atlanan postlar; bir postu yapıştırıp botun nasıl okuduğunu dene.', badge: queued ? String(queued) : undefined },
    { id: 'odds', label: 'Oranlar', hint: 'Paylaşılan oranlar ve sonuçları; toplu Kazandı / Kaybetti.' },
  ]
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Radio className="size-4 text-accent" aria-hidden="true" />
        Özel oran akışı
        <Trophy className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
      </div>
      <SubTabs label="Oran botu bölümleri" views={views} view={view} onChange={setView} />
      <div hidden={view !== 'setup'} className="flex flex-col gap-5">
        <Flow />
        <SetupCard config={props.config} bots={props.bots} status={props.status} />
      </div>
      <div hidden={view !== 'sources'} className="flex flex-col gap-5">
        <SourcesCard sources={props.sources} links={props.links ?? []} sharedRules={props.sharedRules ?? []} />
        <SharedRulesCard rules={props.sharedRules ?? []} action={saveSharedRulesAction} />
      </div>
      <div hidden={view !== 'queue'} className="flex flex-col gap-5">
        <OddsQueueCard items={props.queue ?? []} />
        <TestCard sources={props.sources} />
      </div>
      <div hidden={view !== 'odds'} className="flex flex-col gap-5">
        <OddsListCard initial={props.odds} />
      </div>
    </div>
  )
}

type OddsView = 'setup' | 'sources' | 'queue' | 'odds'
