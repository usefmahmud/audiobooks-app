import { supabase } from '@/services/api/client'
import { withOfflineCache } from '@/services/api/offline-cache'

export type PersonIndexEntry = { id: string; name: string; count: number }

type Kind = 'authors' | 'narrators'

export async function fetchPeopleIndex(kind: Kind): Promise<PersonIndexEntry[]> {
  return withOfflineCache(`people-index:${kind}`, async () => {
    const { data, error } = await supabase
      .from(kind)
      .select('id, name, books(count)')
    if (error) throw error
    return (data ?? [])
      .map((row) => ({
        id: row.id as string,
        name: row.name as string,
        count: Number((row as { books?: { count?: number }[] }).books?.[0]?.count ?? 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  })
}
