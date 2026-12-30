import { supabase } from '@/services/api/client'
import { fileExtension } from '@/features/admin/admin-utils'

const MAX_COVER_BYTES = 8 * 1024 * 1024

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Reads an audio file's duration in the browser without uploading it.
 * Resolves to rounded seconds, or null when metadata can't be read.
 */
export function readAudioDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    let settled = false

    const finish = (value: number | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      audio.onloadedmetadata = null
      audio.onerror = null
      audio.src = ''
      URL.revokeObjectURL(url)
      resolve(value)
    }

    const timer = window.setTimeout(() => finish(null), 15000)
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => {
      const duration = audio.duration
      finish(Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null)
    }
    audio.onerror = () => finish(null)
    audio.src = url
  })
}

async function optimizeCoverImage(file: File): Promise<{ blob: Blob; contentType: string; ext: string }> {
  try {
    const bitmap = await createImageBitmap(file)
    const maxWidth = 900
    const scale = Math.min(1, maxWidth / bitmap.width)
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return { blob: file, contentType: file.type || 'image/jpeg', ext: fileExtension(file.name, 'jpg') }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82))
    if (!blob || blob.size === 0) return { blob: file, contentType: file.type || 'image/jpeg', ext: fileExtension(file.name, 'jpg') }
    return { blob, contentType: 'image/webp', ext: 'webp' }
  } catch {
    return { blob: file, contentType: file.type || 'image/jpeg', ext: fileExtension(file.name, 'jpg') }
  }
}

export async function uploadCover(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('الملف المختار مش صورة.')
  }
  if (file.size > MAX_COVER_BYTES) {
    throw new Error('حجم صورة الغلاف أكبر من 8 ميجا.')
  }
  const optimized = await optimizeCoverImage(file)
  const path = `books/${uid()}.${optimized.ext}`
  const { error } = await supabase.storage.from('covers').upload(path, optimized.blob, {
    contentType: optimized.contentType,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return path
}

export async function uploadChapterAudio(bookId: string, file: File): Promise<string> {
  const path = `books/${bookId}/${uid()}.${fileExtension(file.name, 'mp3')}`
  const { error } = await supabase.storage.from('audio').upload(path, file, {
    contentType: file.type || 'audio/mpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return path
}

/** Best-effort removal so a deleted chapter doesn't leave its audio behind. */
export async function removeAudioFile(path: string): Promise<void> {
  try {
    await supabase.storage.from('audio').remove([path])
  } catch (error) {
    console.warn('audio cleanup failed', error)
  }
}
