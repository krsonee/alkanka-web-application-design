'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { trackPromo } from '@/lib/promo-client'
import { PlainBanner, SlidePicture } from '@/components/alkanka/slide-picture'
import type { HeroSlide } from './hero-slides'

const SLIDE_MS = 6000
const SWIPE_PX = 48
const SIZES = '(min-width: 1280px) 1200px, 100vw'

type Props = {
  slides: HeroSlide[]
  eyebrow: string
  title: string
  highlight: string
  text: string
  primary: { label: string; href: string }
  secondary: { label: string; href: string }
}

// The panel's highlight word is kept in the copy but no longer painted in a second colour: one-word gold headlines read as template work.
function Title({ title }: { title: string; highlight: string }) {
  const [first, ...rest] = title.split(', ')
  const lines = rest.length ? [`${first},`, rest.join(', ')] : [title]
  return (
    <h2 className="text-balance font-display text-[2.125rem] font-bold leading-[1.04] tracking-[-0.02em] text-foreground sm:text-5xl lg:text-[3.25rem]">
      {lines.map((line, i) => (
        <span key={i} className="block">
          {line}
        </span>
      ))}
    </h2>
  )
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex w-fit items-center gap-2 rounded-md bg-primary/12 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
      {children}
    </p>
  )
}

const ctaClass = 'alk-btn h-12 px-6 max-sm:flex-1 max-sm:px-4'
const primaryClass = 'alk-btn-primary font-bold'
const copyClass = 'col-start-1 row-start-1 flex flex-col gap-6 max-sm:gap-4'
const outside = (href: string) => (href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})

/**
 * Guest hero. From tablets up the picture sits behind the copy inside a framed card; on phones the picture runs
 * edge to edge on top, the copy sits under it on the page itself and the slide buttons become thin progress bars.
 *
 * Slides come from the panel's slider list. A game slide shows the page's own cover copy, a slide with its own
 * words shows those, and a banner that carries its words in the picture is shown clean: no copy, no shading.
 * Every copy sits in the same grid cell, so the box keeps one height whichever slide is up.
 */
export function HeroSlider({ slides, eyebrow, title, highlight, text, primary, secondary }: Props) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = useRef<number | null>(null)
  const count = slides.length
  const index = count ? Math.min(active, count - 1) : 0
  const current = slides[index]
  const look = current?.look ?? 'cover'
  const currentId = current && current.look !== 'cover' ? current.id : null

  useEffect(() => {
    if (paused || count < 2) return
    const id = setTimeout(() => setActive((i) => (i + 1) % count), SLIDE_MS)
    return () => clearTimeout(id)
  }, [active, paused, count])

  useEffect(() => {
    if (currentId) trackPromo('slide', currentId, 'view')
  }, [currentId])

  const swipe = (dx: number) => {
    if (count < 2 || Math.abs(dx) < SWIPE_PX) return
    setActive((i) => (i + (dx < 0 ? 1 : count - 1)) % count)
  }

  return (
    <section
      aria-label="Öne çıkanlar"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (touchX.current !== null) swipe(e.changedTouches[0].clientX - touchX.current)
        touchX.current = null
        setPaused(false)
      }}
      className="relative isolate flex min-h-[440px] flex-col justify-end overflow-hidden rounded-[1.125rem] border border-border bg-card shadow-[inset_0_1px_0_oklch(1_0_0/0.05)] max-sm:-mx-4 max-sm:min-h-0 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:min-h-[460px]"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 max-sm:bottom-auto max-sm:h-80">
        {slides.map((slide, i) =>
          slide.look === 'plain' ? null : (
            <SlidePicture
              key={slide.id}
              image={slide.image}
              mobileImage={slide.mobileImage}
              priority={i === 0}
              sizes={SIZES}
              className={cn(
                'object-cover transition-opacity duration-700',
                slide.game && !slide.mobileImage && 'max-sm:object-[80%_40%]',
                i === index ? 'opacity-100' : 'opacity-0',
              )}
            />
          ),
        )}
        {look !== 'plain' && (
          <>
            <span className="absolute inset-0 bg-[linear-gradient(90deg,var(--card)_0%,color-mix(in_oklch,var(--card)_92%,transparent)_34%,transparent_70%)] max-sm:hidden" />
            <span className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-card to-transparent max-sm:hidden" />
            <span className="absolute inset-0 bg-gradient-to-b from-background/70 via-transparent via-35% to-background sm:hidden" />
          </>
        )}
      </div>

      {slides.map((slide, i) =>
        slide.look === 'plain' ? (
          <Link
            key={slide.id}
            href={slide.href}
            aria-label={slide.name}
            aria-hidden={i === index ? undefined : true}
            tabIndex={i === index ? 0 : -1}
            draggable={false}
            onClick={() => trackPromo('slide', slide.id, 'click')}
            {...outside(slide.href)}
            className={cn(
              'absolute inset-0 overflow-hidden transition-opacity duration-700 max-sm:bottom-auto',
              // A wide banner is short on a phone: it sits above the page's own heading. One drawn for the phone fills the picture area.
              slide.mobileImage ? 'max-sm:h-80' : 'max-sm:h-48',
              i === index ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <PlainBanner image={slide.image} mobileImage={slide.mobileImage} priority={i === 0} sizes={SIZES} />
          </Link>
        ) : null,
      )}

      {/* The copy sits over the banner link; only its own links and buttons take clicks. */}
      <div className="pointer-events-none relative flex flex-col gap-6 p-6 max-sm:gap-4 max-sm:px-4 max-sm:pb-0 max-sm:pt-52 sm:p-10 lg:p-11 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <div className="grid items-end">
          {/* Under a banner the phone keeps the page's own copy below the picture; wider screens show the banner alone. */}
          <div className={cn(copyClass, look === 'text' && 'invisible', look === 'plain' && 'sm:invisible')}>
            <div className={cn('flex flex-col gap-6 max-sm:gap-4', look === 'plain' && current?.mobileImage && 'max-sm:invisible')}>
              <Eyebrow>{eyebrow}</Eyebrow>
              <Title title={title} highlight={highlight} />
            </div>
            <p className="max-w-md text-pretty text-base leading-relaxed text-muted-foreground">{text}</p>
            <div className="flex flex-wrap gap-3 max-sm:gap-2.5">
              <Link href={primary.href} className={cn(ctaClass, primaryClass)}>
                {primary.label}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href={secondary.href} className={cn(ctaClass, 'alk-btn-ghost backdrop-blur')}>
                {secondary.label}
              </Link>
            </div>
          </div>
          {slides.map((slide, i) =>
            slide.look === 'text' ? (
              <div key={slide.id} className={cn(copyClass, i !== index && 'invisible')}>
                {slide.eyebrow && <Eyebrow>{slide.eyebrow}</Eyebrow>}
                <Title title={slide.title} highlight="" />
                {slide.description && <p className="max-w-md text-pretty text-base leading-relaxed text-muted-foreground">{slide.description}</p>}
                <div className="flex flex-wrap gap-3 max-sm:gap-2.5">
                  <Link href={slide.href} onClick={() => trackPromo('slide', slide.id, 'click')} {...outside(slide.href)} className={cn(ctaClass, primaryClass)}>
                    {slide.cta}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : null,
          )}
        </div>

        {count > 1 && (
          <div
            role="tablist"
            aria-label="Slaytlar"
            className="flex gap-1 pt-2 max-sm:absolute max-sm:inset-x-4 max-sm:top-0 max-sm:pt-0 sm:max-w-3xl sm:gap-3"
          >
            {/* One timeline: each slide is a labelled segment, the running one fills while it is up. */}
            {slides.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => setActive(i)}
                className={cn(
                  'group relative flex min-w-0 flex-1 flex-col items-start gap-2 pb-1 pt-3 text-left text-[13px] font-semibold transition-colors max-sm:h-6 max-sm:justify-center max-sm:pb-0 max-sm:pt-0',
                  i === index ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 overflow-hidden rounded-full bg-foreground/15 max-sm:top-1/2 max-sm:h-[3px] max-sm:-translate-y-1/2 max-sm:bg-foreground/30">
                  {i === index && (
                    <span
                      key={`bar-${index}-${paused}`}
                      className="block h-full origin-left bg-primary max-sm:bg-foreground"
                      style={{ animation: paused ? 'none' : `hero-progress ${SLIDE_MS}ms linear forwards` }}
                    />
                  )}
                  {i < index && <span className="block h-full bg-foreground/40" />}
                </span>
                <span className="w-full truncate max-sm:sr-only">{slide.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
