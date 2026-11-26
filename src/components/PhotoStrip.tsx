import { useState } from 'react'
import type { Photo } from '../types/content'
import { Lightbox } from './Lightbox'

/** Thumbnails that open in the lightbox. Renders nothing without loadable images. */
export function PhotoStrip({ photos, media, className = '' }: { photos: Photo[]; media: Record<string, string>; className?: string }) {
  const [index, setIndex] = useState<number | null>(null)
  const ready = photos.filter((p) => media[p.path]).map((p) => ({ ...p, src: media[p.path] }))
  if (!ready.length) return null
  return (
    <>
      <ul className={`strip ${className}`}>
        {ready.map((photo, i) => (
          <li key={photo.path}>
            <button type="button" onClick={() => setIndex(i)} aria-label={`View image: ${photo.alt || `${i + 1} of ${ready.length}`}`}>
              <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>
      <Lightbox photos={ready} index={index} onChange={setIndex} />
    </>
  )
}
