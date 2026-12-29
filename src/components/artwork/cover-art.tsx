import type { CSSProperties } from 'react'
import { BookOpen } from 'lucide-react'
import { cn } from '@/utils/cn'

function coverUrl(path: string | null | undefined) {
  if (!path) return null
  const base = import.meta.env.VITE_SUPABASE_URL as string
  return `${base}/storage/v1/object/public/covers/${path}`
}

type CoverArtProps = {
  title: string
  coverPath?: string | null
  className?: string
  style?: CSSProperties
}

const gradients = [
  ['#0E5B66', '#082F38'],
  ['#4A1428', '#1D0A14'],
  ['#1A2A5B', '#0A1028'],
  ['#5C2A1A', '#24100A'],
  ['#2E4A2A', '#101C0E'],
  ['#2A1B4A', '#120A24'],
]

function hash(value: string) {
  let n = 0
  for (const char of value) n = (n + char.codePointAt(0)!) % 997
  return n
}

export function CoverArt({ title, coverPath, className, style }: CoverArtProps) {
  const src = coverUrl(coverPath)
  if (src) {
    return (
      <img
        className={cn('block aspect-[3/4.2] w-full rounded-md bg-surface-raised object-cover', className)}
        src={src}
        alt={`غلاف ${title}`}
        loading="lazy"
        style={style}
      />
    )
  }
  const [from, to] = gradients[hash(title) % gradients.length]
  return (
    <div
      className={cn(
        'flex aspect-[3/4.2] w-full flex-col items-center justify-center gap-2 rounded-md bg-surface-raised p-3 text-center font-display text-[13px] text-[#fff8ef]',
        className,
      )}
      style={{ background: `linear-gradient(145deg, ${from}, ${to})`, ...style }}
      role="img"
      aria-label={`غلاف ${title}`}
    >
      <BookOpen size={22} aria-hidden="true" />
      <span>{title}</span>
    </div>
  )
}
