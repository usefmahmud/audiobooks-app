import { supabase } from '@/services/api/client'

export async function createSignedAudioUrl(audioPath: string, expiresIn = 3600) {
  const { data, error } = await supabase.storage.from('audio').createSignedUrl(audioPath, expiresIn)
  if (error) throw error
  return data.signedUrl
}

export function coverUrl(path: string | null | undefined) {
  if (!path) return null
  const base = import.meta.env.VITE_SUPABASE_URL as string
  return `${base}/storage/v1/object/public/covers/${path}`
}
