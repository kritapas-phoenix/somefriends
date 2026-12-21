import { supabase } from './supabase'
import { uid } from './id'

const BUCKET = 'chat-media'
const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
}
const urlCache = new Map()

function megabytes(bytes) {
  return Math.round((bytes / 1048576) * 10) / 10
}

function readAudioDuration(file) {
  return new Promise((resolve) => {
    const src = URL.createObjectURL(file)
    const audio = new Audio()
    const finish = (value) => {
      URL.revokeObjectURL(src)
      resolve(value)
    }
    audio.preload = 'metadata'
    audio.onloadedmetadata = () =>
      finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 10) / 10 : null)
    audio.onerror = () => finish(null)
    audio.src = src
  })
}

export function acceptedTypes(settings) {
  return [...settings.image_mime_types, ...settings.audio_mime_types].join(',')
}

export async function prepareMedia(file, settings) {
  if (settings.image_mime_types.includes(file.type)) {
    if (file.size > settings.image_max_bytes) {
      return { error: `Photos can be up to ${megabytes(settings.image_max_bytes)} MB.` }
    }
    return { kind: 'image', duration: null }
  }

  if (settings.audio_mime_types.includes(file.type)) {
    if (file.size > settings.audio_max_bytes) {
      return { error: `Audio files can be up to ${megabytes(settings.audio_max_bytes)} MB.` }
    }
    const duration = await readAudioDuration(file)
    if (duration && duration > settings.audio_max_seconds) {
      return { error: `Audio clips can be up to ${Math.round(settings.audio_max_seconds / 60)} minutes long.` }
    }
    return { kind: 'audio', duration }
  }

  return { error: 'You can send JPG, PNG or WebP photos, and MP3, M4A, WebM or OGG audio.' }
}

export async function sendMediaMessage(chatId, senderId, file, media) {
  const path = `${chatId}/${uid()}.${EXTENSIONS[file.type] ?? 'bin'}`
  const upload = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
  if (upload.error) return { data: null, error: upload.error }

  return supabase
    .from('messages')
    .insert({ chat_id: chatId, sender_id: senderId, type: media.kind, media_path: path, media_duration: media.duration })
    .select()
    .single()
}

export async function getMediaUrl(path) {
  const cached = urlCache.get(path)
  if (cached && cached.expires > Date.now()) return cached.url
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error) throw error
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
  return data.signedUrl
}