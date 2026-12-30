import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, Disc3, LibraryBig } from 'lucide-react'
import { fetchAlbums, fetchSeriesList } from '@/services/api'
import { CoverArt, EmptyState, ErrorState, LoadingState } from '@/components'
import { countLabel } from '@/utils/format'

export function CollectionsPage() {
  const albumsQuery = useQuery({ queryKey: ['albums'], queryFn: fetchAlbums })
  const seriesQuery = useQuery({ queryKey: ['series-list'], queryFn: fetchSeriesList })
  if (albumsQuery.isLoading || seriesQuery.isLoading) return <LoadingState />
  if (albumsQuery.isError && seriesQuery.isError) return <ErrorState message="تعذر تحميل المجموعات" onRetry={() => { void albumsQuery.refetch(); void seriesQuery.refetch() }} />
  const series = seriesQuery.data ?? []
  const albums = albumsQuery.data ?? []
  if (!series.length && !albums.length) return <EmptyState title="مفيش مجموعات" note="لسه مفيش سلاسل أو ألبومات منشورة." />
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-accent-text">المكتبة</p>
        <h1 className="m-0 font-display text-[clamp(24px,2.6vw,34px)] leading-tight">المجموعات</h1>
        <p className="mb-0 mt-1.5 text-xs text-muted-foreground">سلاسل مرتبة وألبومات مختارة.</p>
      </div>
      {series.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><LibraryBig size={15} /> السلاسل</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {series.map((item) => (
              <Link key={item.id} to="/series/$slug" params={{ slug: item.slug }} className="flex min-h-16 items-center gap-3 rounded-[var(--radius-md)] border border-border bg-card p-3">
                <CoverArt title={item.title} coverPath={item.cover_path} showTitle={false} className="w-11 shrink-0 rounded-[7px]" />
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{item.title}</strong><span className="text-[11px] text-muted-foreground">{countLabel(item.book_series?.length ?? 0, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</span></span>
                <ChevronLeft size={17} className="text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
      {albums.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Disc3 size={15} /> الألبومات</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {albums.map((item) => (
              <Link key={item.id} to="/albums/$slug" params={{ slug: item.slug }} className="flex min-h-16 items-center gap-3 rounded-[var(--radius-md)] border border-border bg-card p-3">
                <CoverArt title={item.title} coverPath={item.cover_path} showTitle={false} className="w-11 shrink-0 rounded-[7px]" />
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{item.title}</strong><span className="text-[11px] text-muted-foreground">{countLabel(item.album_books?.length ?? 0, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}</span></span>
                <ChevronLeft size={17} className="text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
