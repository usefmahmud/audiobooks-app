import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'

export function TopbarSearch() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void navigate({ to: '/explore', search: { q: query.trim() || undefined } })
  }

  return (
    <form
      className="hidden h-11 w-[min(420px,42vw)] items-center gap-[9px] rounded-[14px] border border-border bg-card px-[14px] text-muted-foreground transition-[border-color,box-shadow,background-color] focus-within:border-[color-mix(in_srgb,var(--accent)_55%,var(--border))] focus-within:bg-surface-raised focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_12%,transparent)] min-[761px]:flex"
      role="search"
      onSubmit={submit}
    >
      <Search size={17} aria-hidden="true" className="shrink-0" />
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث عن كتاب، مؤلف، أو راوي…"
        aria-label="بحث في المكتبة"
        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
      />
    </form>
  )
}
