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
    <form className="topbar-search" role="search" onSubmit={submit}>
      <Search size={17} aria-hidden="true" />
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث عن كتاب، مؤلف، أو راوي…"
        aria-label="بحث في المكتبة"
      />
    </form>
  )
}
