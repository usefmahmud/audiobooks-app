import { useEffect, useState, type CSSProperties } from 'react'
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
  showTitle?: boolean
  priority?: boolean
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

export function CoverArt({ title, coverPath, className, style, showTitle = true, priority = false }: CoverArtProps) {
  const src = coverUrl(coverPath)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [src])

  const [from, to] = gradients[hash(title) % gradients.length]
  const gradient = { background: `linear-gradient(145deg, ${from}, ${to})` }
  const placeholder = (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 overflow-hidden p-2.5 text-center font-display text-[13px] leading-snug text-[#fff8ef]"
      aria-hidden="true"
    >
      <BookOpen size={22} aria-hidden="true" className="shrink-0" />
      {showTitle && <span className="line-clamp-3 max-w-full break-words">{title}</span>}
    </div>
  )

  if (src && !failed) {
    return (
      <div
        className={cn('relative aspect-[3/4.2] w-full overflow-hidden rounded-md bg-surface-raised', className)}
        style={{ ...gradient, ...style }}
      >
        {!loaded && placeholder}
        <img
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ease-out',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
          src={src}
          alt={`غلاف ${title}`}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      </div>
    )
  }

  return (
    <div
      className={cn('relative aspect-[3/4.2] w-full overflow-hidden rounded-md bg-surface-raised', className)}
      style={{ ...gradient, ...style }}
      role="img"
      aria-label={`غلاف ${title}`}
    >
      {placeholder}
    </div>
  )
}
