import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect } from 'react'
import type { Photo } from '../types/content'
import { Dialog } from './Dialog'

interface Props {
  photos: (Photo & { src: string })[]
  index: number | null
  onChange: (index: number | null) => void
}

export function Lightbox({ photos, index, onChange }: Props) {
  const open = index !== null && Boolean(photos[index])
  const step = (delta: number) => onChange(((index ?? 0) + delta + photos.length) % photos.length)

  useEffect(() => {
    if (!open || photos.length < 2) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1)
      if (event.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const photo = open ? photos[index!] : null
  return (
    <Dialog open={open} onClose={() => onChange(null)} label="Image viewer" className="dialog--lightbox">
      {photo && (
        <figure className="lightbox">
          <img src={photo.src} alt={photo.alt} />
          <figcaption>
            <span>{photo.alt || 'Untitled image'}</span>
            {photos.length > 1 && (
              <span className="lightbox__controls">
                <button type="button" onClick={() => step(-1)} aria-label="Previous image"><ChevronLeft aria-hidden /></button>
                <span className="mono">{index! + 1} / {photos.length}</span>
                <button type="button" onClick={() => step(1)} aria-label="Next image"><ChevronRight aria-hidden /></button>
              </span>
            )}
          </figcaption>
        </figure>
      )}
    </Dialog>
  )
}
