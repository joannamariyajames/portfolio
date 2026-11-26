import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Dialog } from '../../components/Dialog'
import { SmartLink } from '../../components/ExtLink'
import { formatDate } from '../../lib/format'
import type { TimelineEntry } from '../../types/content'

interface Props {
  entry: TimelineEntry | null
  media: Record<string, string>
  previous: TimelineEntry | null
  next: TimelineEntry | null
  onSelect: (id: string | null) => void
}

export function MilestoneDialog({ entry, media, previous, next, onSelect }: Props) {
  const image = entry?.image_path ? media[entry.image_path] : undefined
  return (
    <Dialog open={Boolean(entry)} onClose={() => onSelect(null)} labelledBy="milestone-title" className="dialog--sheet">
      {entry && (
        <article className="detail" key={entry.id}>
          {image && <img className="detail__image" src={image} alt={entry.image_alt} />}
          <p className="detail__meta mono">
            <span>{formatDate(entry.month, entry.year) ?? 'Date coming soon'}</span>
            <span>{entry.category}</span>
          </p>
          <h3 id="milestone-title">{entry.title}</h3>
          {entry.description && <p className="detail__body">{entry.description}</p>}
          {entry.technologies.length > 0 && (
            <>
              <h4 className="mono">Technologies</h4>
              <ul className="tags">{entry.technologies.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
          {entry.links.length > 0 && (
            <>
              <h4 className="mono">Links</h4>
              <ul className="detail__links">
                {entry.links.map((link) => <li key={`${link.label}${link.url}`}><SmartLink url={link.url} className="link">{link.label}</SmartLink></li>)}
              </ul>
            </>
          )}
          <div className="detail__pager">
            <button type="button" disabled={!previous} onClick={() => previous && onSelect(previous.id)}>
              <ChevronLeft aria-hidden size={18} /> Previous
            </button>
            <button type="button" disabled={!next} onClick={() => next && onSelect(next.id)}>
              Next <ChevronRight aria-hidden size={18} />
            </button>
          </div>
        </article>
      )}
    </Dialog>
  )
}
