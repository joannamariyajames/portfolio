export const ACCEPTED_IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
const MAX_EDGE = 2400

export function checkImageFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_IMAGES.includes(file.type)) return 'Use a JPEG, PNG, WebP or AVIF image.'
  if (file.size > MAX_SOURCE_BYTES) return 'That image is larger than 25 MB.'
  return null
}

export const fitWithin = (width: number, height: number, edge = MAX_EDGE) => {
  const scale = Math.min(1, edge / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))

/**
 * Decodes, downsizes and re-encodes in the browser. Anything that is not really
 * an image fails to decode, and camera metadata (including GPS) is dropped.
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; extension: 'webp' | 'jpg' }> {
  const problem = checkImageFile(file)
  if (problem) throw new Error(problem)
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('That file could not be read as an image.')
  })
  const size = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, size)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot process images.')
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  bitmap.close()

  let blob = await toBlob(canvas, 'image/webp')
  if (!blob || blob.type !== 'image/webp') {
    // Browsers without WebP encoding: flatten onto white and use JPEG.
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, size.width, size.height)
    blob = await toBlob(canvas, 'image/jpeg')
  }
  if (!blob) throw new Error('The image could not be processed.')
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error('The processed image is still larger than 8 MB.')
  return { blob, extension: blob.type === 'image/webp' ? 'webp' : 'jpg' }
}
