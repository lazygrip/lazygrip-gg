// Make a picture small in the browser before it is uploaded. A phone photo is a
// couple of MB; the site draws avatars at under 100px. Falls back to the
// original file whenever shrinking fails or would not actually save anything.
export type PictureKind = 'avatar' | 'banner'

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

export function shrunkSize(width: number, height: number, kind: PictureKind) {
  // Avatars are cropped to a circle, so the SHORT side is what has to stay sharp.
  const scale = kind === 'avatar'
    ? Math.min(1, 256 / Math.min(width, height), 1024 / Math.max(width, height))
    : Math.min(1, 1600 / width)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export async function shrinkImage(file: File, kind: PictureKind): Promise<File> {
  // Anything the buckets do not take is left alone, so it is refused as before.
  if (!EXT[file.type]) return file
  try {
    // from-image keeps phone photos the right way up.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const size = shrunkSize(bitmap.width, bitmap.height, kind)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) return file
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, size.width, size.height)
    bitmap.close()

    const encode = (type: string) =>
      new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.85))
    let blob = await encode('image/webp')
    // Some browsers cannot write WebP and hand back a PNG instead.
    if (blob?.type !== 'image/webp') blob = await encode(file.type)
    if (!blob || !EXT[blob.type] || blob.size >= file.size) return file
    return new File([blob], `picture.${EXT[blob.type]}`, { type: blob.type })
  } catch {
    return file
  }
}
