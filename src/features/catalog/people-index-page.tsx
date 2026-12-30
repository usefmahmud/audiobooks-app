import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, PenLine, Search, UserRound } from 'lucide-react'
import { fetchPeopleIndex } from '@/services/api/people'
import { arabicIncludes } from '@/utils/normalize-arabic'
import { countLabel } from '@/utils/format'
import { EmptyState, ErrorState, LoadingState } from '@/components'
import { Input } from '@/components/ui/input'
import { track } from '@/features/analytics'

function PeopleIndexPage({ kind }: { kind: 'authors' | 'narrators' }) {
  const isAuthors = kind === 'authors'
  const [query, setQuery] = useState('')
  const peopleQuery = useQuery({ queryKey: ['people-index', kind], queryFn: () => fetchPeopleIndex(kind) })
  const tracked = useMemo(() => ({ done: false }), [kind])

  useEffect(() => {
    if (tracked.done) return
    tracked.done = true
    track('people_index_opened', { kind })
  }, [kind, tracked])

  const people = peopleQuery.data ?? []
  const filtered = query.trim() ? people.filter((person) => arabicIncludes(person.name, query)) : people

  if (peopleQuery.isLoading) return <LoadingState />
  if (peopleQuery.isError) return <ErrorState message="تعذر تحميل القائمة" onRetry={() => void peopleQuery.refetch()} />

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-1.5 text-[11px] font-semibold text-accent-text">المكتبة</p>
        <h1 className="m-0 font-display text-[clamp(24px,2.6vw,34px)] leading-tight">
          {isAuthors ? 'المؤلفون' : 'الرواة'}
        </h1>
        <p className="mb-0 mt-1.5 text-xs text-muted-foreground">
          {isAuthors ? 'كل مؤلف له كتب في أصداء.' : 'كل راوي له تسجيلات في أصداء.'}
        </p>
      </div>

      <div className="flex min-h-12 items-center gap-2.5 rounded-full border border-border bg-card px-4 text-muted-foreground">
        <Search size={18} aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={isAuthors ? 'ابحث باسم المؤلف…' : 'ابحث باسم الراوي…'}
          aria-label={isAuthors ? 'بحث في المؤلفين' : 'بحث في الرواة'}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          className="h-11 min-w-0 rounded-full border-0 bg-transparent px-0 py-0 focus-visible:ring-0"
        />
      </div>

      {filtered.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {filtered.map((person) => (
            <li key={person.id}>
              <Link
                to={isAuthors ? '/authors/$authorId' : '/narrators/$narratorId'}
                params={isAuthors ? { authorId: person.id } : { narratorId: person.id }}
                className="flex min-h-16 items-center gap-3 rounded-[var(--radius-md)] border border-border bg-card px-3.5 py-3 transition-colors hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--border))]"
              >
                <span className="grid size-10 flex-none place-items-center rounded-full bg-surface text-accent-text" aria-hidden="true">
                  {isAuthors ? <PenLine size={18} /> : <UserRound size={18} />}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-[13px]">{person.name}</strong>
                  <span className="text-[11px] text-muted-foreground">
                    {countLabel(person.count, { one: 'كتاب واحد', two: 'كتابان', few: '{n} كتب', many: '{n} كتابًا' })}
                  </span>
                </span>
                <ChevronLeft size={17} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="مفيش نتائج" note={query.trim() ? 'جرّب اسم تاني.' : 'لسه مفيش بيانات هنا.'} />
      )}
    </div>
  )
}

export function AuthorsIndexPage() {
  return <PeopleIndexPage kind="authors" />
}

export function NarratorsIndexPage() {
  return <PeopleIndexPage kind="narrators" />
}
