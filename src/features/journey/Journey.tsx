import { ArrowDownUp, ArrowUpRight } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatDate, pad } from '../../lib/format'
import { sortByDate, unique, type Direction } from '../../lib/sort'
import { useSite } from '../shell/PublicLayout'
import { MilestoneDialog } from './MilestoneDialog'

export function Journey() {
  const { timeline: entries, media, profile } = useSite()
  useDocumentTitle(`Journey — ${profile.name}`)
  const [category, setCategory] = useState('All')
  const [direction, setDirection] = useState<Direction>('asc')
  const [params, setParams] = useSearchParams()

  const categories = useMemo(() => unique(entries.map((e) => e.category)), [entries])
  const current = categories.includes(category) ? category : 'All'
  const visible = useMemo(
    () => sortByDate(entries.filter((e) => current === 'All' || e.category === current), direction),
    [entries, current, direction],
  )
  const id = params.get('milestone')
  const openIndex = visible.findIndex((e) => e.id === id)
  const opened = openIndex >= 0 ? visible[openIndex] : (entries.find((e) => e.id === id) ?? null)

  const select = useCallback((next: string | null) => {
    setParams(next ? { milestone: next } : {}, { replace: true })
  }, [setParams])

  return (
    <div className="page page--journey" tabIndex={0} role="region" aria-label="Journey">
      <header className="page__head">
        <p className="sticker">the journey</p>
        <h1>The story <em>so far</em></h1>
      </header>
      {entries.length === 0 ? (
        <p className="empty">Nothing here yet.</p>
      ) : (
        <>
          <div className="toolbar">
            {categories.length > 1 && (
              <div className="chips" role="group" aria-label="Filter by category">
                {['All', ...categories].map((name) => (
                  <button key={name} type="button" className="chip" aria-pressed={current === name} onClick={() => setCategory(name)}>
                    {name}<span className="chip__count">{name === 'All' ? entries.length : entries.filter((e) => e.category === name).length}</span>
                  </button>
                ))}
              </div>
            )}
            {visible.length > 1 && (
              <button type="button" className="chip" onClick={() => setDirection((d) => (d === 'asc' ? 'desc' : 'asc'))}>
                <ArrowDownUp aria-hidden size={16} /><span className="sr-only">Sort order: </span>{direction === 'asc' ? 'Oldest first' : 'Newest first'}
              </button>
            )}
          </div>
          <p className="sr-only" role="status">{visible.length} {visible.length === 1 ? 'entry' : 'entries'} shown</p>
          <ol className="blocks">
            {visible.map((entry, i) => (
              <li key={entry.id}>
                <button type="button" className="block" onClick={() => select(entry.id)} aria-haspopup="dialog">
                  <span className="block__number" aria-hidden="true">{pad(i + 1)}</span>
                  {entry.image_path && media[entry.image_path] && <img src={media[entry.image_path]} alt="" loading="lazy" />}
                  <span className="block__meta">
                    <span>{entry.category}</span>
                    {formatDate(entry.month, entry.year) && <span>{formatDate(entry.month, entry.year)}</span>}
                  </span>
                  <span className="block__title">{entry.title}</span>
                  <span className="block__summary">{entry.description || 'More about this one soon.'}</span>
                  <span className="block__open">Open <ArrowUpRight aria-hidden size={18} /></span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      <MilestoneDialog
        entry={opened}
        media={media}
        previous={openIndex > 0 ? visible[openIndex - 1] : null}
        next={openIndex >= 0 ? (visible[openIndex + 1] ?? null) : null}
        onSelect={select}
      />
    </div>
  )
}
