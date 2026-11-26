import { useState } from 'react'
import { Placeholder, type ArtKind } from './Placeholder'

interface Props {
  src: string | undefined | null
  alt: string
  art: ArtKind
  note: string
  className?: string
  eager?: boolean
}

export function Media({ src, alt, art, note, className = '', eager }: Props) {
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <div className={`media ${className}`}>
      {src && failed !== src ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(src)} />
      ) : (
        <Placeholder kind={art} note={src ? 'Image could not be loaded' : note} />
      )}
    </div>
  )
}
