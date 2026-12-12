import { cloudClient } from '../../services/cloud/client'
import { cloudConfig } from '../../services/cloud/config'

/**
 * Profile photos are decoded and re-encoded in the browser before upload. This
 * rejects disguised files (SVG, HTML, executables), drops EXIF metadata, caps
 * dimensions and produces a small JPEG. Storage policies then restrict writes
 * to the owner's own folder.
 */
export const AVATAR_BUCKET = 'avatars'
export const AVATAR_MAX_INPUT_BYTES = 8 * 1024 * 1024
export const AVATAR_OUTPUT_SIZE = 512
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

export function avatarUrl(path?: string | null, updatedAt?: string | null): string | undefined {
  if (!path || cloudConfig.state !== 'configured') return undefined
  const version = updatedAt && Number.isFinite(new Date(updatedAt).getTime()) ? `?v=${new Date(updatedAt).getTime()}` : ''
  return `${cloudConfig.url}/storage/v1/object/public/${AVATAR_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}${version}`
}

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file)
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally { URL.revokeObjectURL(url) }
}

export async function prepareAvatar(file: File): Promise<{ blob: Blob; preview: string }> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.')
  if (file.size > AVATAR_MAX_INPUT_BYTES) throw new Error('Choose an image smaller than 8 MB.')
  const source = await decode(file).catch(() => { throw new Error('That file is not a readable image.') })
  const width = source.width, height = source.height
  if (width < 64 || height < 64) throw new Error('Choose an image at least 64 × 64 pixels.')
  if (width > 8192 || height > 8192) throw new Error('Choose an image no larger than 8192 pixels per side.')
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_OUTPUT_SIZE
  canvas.height = AVATAR_OUTPUT_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot prepare the image.')
  const side = Math.min(width, height)
  context.drawImage(source, (width - side) / 2, (height - side) / 2, side, side,
    0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86))
  if (!blob) throw new Error('The image could not be prepared. Try another photo.')
  return { blob, preview: URL.createObjectURL(blob) }
}

export async function uploadAvatar(folder: string, blob: Blob): Promise<string> {
  const path = `${folder}/avatar.jpg`
  const { error } = await (await cloudClient()).storage.from(AVATAR_BUCKET)
    .upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
  if (error) throw new Error(error.message)
  return path
}

/** Removes an unreferenced object; a failed cleanup never blocks the profile. */
export async function removeAvatarObject(path?: string | null) {
  if (!path) return
  try { await (await cloudClient()).storage.from(AVATAR_BUCKET).remove([path]) } catch { /* retry later */ }
}
