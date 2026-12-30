export type Profile = {
  id: string
  name: string
  avatar_url: string | null
  role: 'listener' | 'admin'
  playback_speed: number
}

export type Author = {
  id: string
  name: string
}

export type Narrator = {
  id: string
  name: string
}

export type Book = {
  id: string
  title: string
  slug: string
  description: string
  cover_path: string | null
  author_id: string | null
  narrator_id: string | null
  language: string
  status: 'draft' | 'published'
  rights_note: string | null
  published_at: string | null
  created_at: string
  authors?: { name: string; id?: string } | null
  narrators?: { name: string; id?: string } | null
  book_genres?: { genres: { name: string; slug: string } | null }[]
}

export type Chapter = {
  id: string
  book_id: string
  title: string
  position: number
  audio_path: string
  duration_sec: number | null
  peaks: number[] | null
}

export type Series = {
  id: string
  title: string
  slug: string
  description: string
  cover_path: string | null
  status: 'draft' | 'published'
  published_at: string | null
  created_at: string
  book_series?: { position: number; books: Book | null }[]
}

export type Album = {
  id: string
  title: string
  slug: string
  description: string
  cover_path: string | null
  status: 'draft' | 'published'
  published_at: string | null
  album_books?: { position: number; books: Book | null }[]
}

export type Progress = {
  user_id: string
  chapter_id: string
  position_sec: number
  completed: boolean
  updated_at: string
  chapters?: Chapter & { books?: Book | null }
}

export type Bookmark = {
  id: string
  user_id: string
  chapter_id: string
  position_sec: number
  note: string
  created_at: string
  chapters?: Chapter & { books?: Book | null }
}

export type Favorite = {
  user_id: string
  book_id: string
  created_at: string
  books?: Book | null
}
