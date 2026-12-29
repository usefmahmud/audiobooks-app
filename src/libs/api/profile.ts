import { supabase } from '@/libs/api/client'
import type { Profile } from '@/libs/domain/types'

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('id, name, avatar_url, role, playback_speed').eq('id', userId).single()
  if (error) throw error
  return data as Profile
}

export async function updatePlaybackSpeed(userId: string, speed: number) {
  const { error } = await supabase.from('profiles').update({ playback_speed: speed }).eq('id', userId)
  if (error) throw error
}
