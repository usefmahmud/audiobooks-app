export const BOOKMARK_NOTE_MAX = 500

/** Trims whitespace and caps notes at the column/UX limit. */
export function cleanBookmarkNote(note: string | null | undefined) {
  return (note ?? '').trim().slice(0, BOOKMARK_NOTE_MAX)
}
