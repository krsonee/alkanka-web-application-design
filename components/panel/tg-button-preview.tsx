import { Sparkles } from 'lucide-react'
import type { ButtonStyle } from '@/lib/tg-buttons'

type Shown = { text: string; style?: ButtonStyle; emoji?: string }

const TONE: Record<ButtonStyle | 'none', string> = {
  none: 'bg-foreground/10 text-foreground',
  primary: 'bg-[#3390ec] text-[#ffffff]',
  success: 'bg-[#31b545] text-[#ffffff]',
  danger: 'bg-[#e53935] text-[#ffffff]',
}

/** Roughly how Telegram lays the buttons out under the message. Colors are Telegram's own, not the site theme. */
export function TgButtonPreview({ rows, caption = 'Telegram\u2019da böyle görünür' }: { rows: Shown[][]; caption?: string }) {
  const visible = rows.map((row) => row.filter((b) => b.text.trim())).filter((row) => row.length)
  if (!visible.length) return null
  return (
    <div className="flex flex-col gap-1.5" aria-label={caption}>
      <span className="text-xs font-medium text-muted-foreground">{caption}</span>
      <div className="flex max-w-sm flex-col gap-1 rounded-xl bg-muted p-2">
        {visible.map((row, r) => (
          <div key={r} className="flex gap-1">
            {row.map((b, i) => (
              <span
                key={i}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-center text-[13px] font-medium ${TONE[b.style ?? 'none']}`}
              >
                {b.emoji && <Sparkles className="size-3.5 shrink-0" aria-label="premium emoji" />}
                <span className="truncate">{b.text}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
