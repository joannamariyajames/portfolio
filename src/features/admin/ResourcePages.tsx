import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Failure, Loading } from '../../components/Status'
import { SITE_QUERY_KEY } from '../../hooks/useSiteContent'
import { SKILL_STATUSES, type SkillStatus } from '../../types/content'
import { createRow, deleteRow, describeError, listRows, reorder, updateRow, type Row } from './api'
import { Confirm } from './Confirm'
import { EntryForm } from './EntryForm'
import type { Resource } from './resources'
import { useToast } from './toast'

export function useRows(resource: Resource) {
  return useQuery({ queryKey: ['admin', resource.table], queryFn: () => listRows(resource.table) })
}

function useRefresh() {
  const client = useQueryClient()
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ['admin'] }),
    client.invalidateQueries({ queryKey: SITE_QUERY_KEY }),
  ])
}

export function ResourceList({ resource }: { resource: Resource }) {
  const { data: rows, isPending, error, refetch } = useRows(resource)
  const [view, setView] = useState<'all' | 'published' | 'draft'>('all')
  const [query, setQuery] = useState('')
  const [doomed, setDoomed] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const refresh = useRefresh()

  if (isPending) return <Loading label={`Loading ${resource.plural.toLowerCase()}`} />
  if (error) return <Failure title="Couldn’t load this list" message={describeError(error)} onRetry={() => void refetch()} />

  const needle = query.trim().toLowerCase()
  const visible = rows.filter((r) =>
    (view === 'all' || r.published === (view === 'published')) &&
    (!needle || `${resource.title(r)} ${resource.meta(r)}`.toLowerCase().includes(needle)))
  const filtered = view !== 'all' || needle !== ''

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true)
    try {
      await action()
      await refresh()
      toast('success', message)
    } catch (e) {
      toast('error', describeError(e))
    } finally {
      setBusy(false)
    }
  }

  const move = (index: number, delta: number) => {
    const ids = rows.map((r) => r.id)
    ids.splice(index + delta, 0, ...ids.splice(index, 1))
    void run(() => reorder(resource.table, ids), 'Order saved.')
  }

  return (
    <>
      <div className="page-head">
        <h1>{resource.plural}</h1>
        <Link to="new" className="button"><Plus aria-hidden size={18} /> Add {resource.singular}</Link>
      </div>

      {rows.length === 0 ? (
        <div className="blank">
          <p>No {resource.plural.toLowerCase()} yet.</p>
          <Link to="new" className="button">Add your first {resource.singular}</Link>
        </div>
      ) : (
        <>
          <div className="list-tools">
            <div className="chips" role="group" aria-label="Filter by publication">
              {(['all', 'published', 'draft'] as const).map((key) => (
                <button type="button" key={key} className="chip" aria-pressed={view === key} onClick={() => setView(key)}>
                  {{ all: 'All', published: 'Published', draft: 'Drafts' }[key]}
                  <span className="chip__count">{key === 'all' ? rows.length : rows.filter((r) => r.published === (key === 'published')).length}</span>
                </button>
              ))}
            </div>
            <label className="search"><Search aria-hidden size={16} /><span className="sr-only">Search {resource.plural.toLowerCase()}</span>
              <input type="search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <p className="list-note">{resource.orderHelp}{filtered && ' Clear the filter and search to reorder.'}</p>
          {visible.length === 0 ? (
            <div className="blank"><p>Nothing matches.</p><button type="button" className="button button--ghost" onClick={() => { setView('all'); setQuery('') }}>Clear filters</button></div>
          ) : (
            <ul className="records">
              {visible.map((row) => {
                const index = rows.indexOf(row)
                const title = resource.title(row)
                return (
                  <li key={row.id}>
                    <div className="records__order">
                      <button type="button" className="icon-button" disabled={busy || filtered || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${title} up`}><ArrowUp aria-hidden size={15} /></button>
                      <button type="button" className="icon-button" disabled={busy || filtered || index === rows.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${title} down`}><ArrowDown aria-hidden size={15} /></button>
                    </div>
                    <div className="records__main">
                      <Link to={row.id}>{title}</Link>
                      <p>{resource.meta(row)}</p>
                    </div>
                    {resource.table === 'skills' && (
                      <label className="records__status"><span className="sr-only">Status of {title}</span>
                        <select value={String(row.status)} disabled={busy} onChange={(e) => void run(() => updateRow('skills', row.id, { status: e.target.value }), `${title} marked “${SKILL_STATUSES[e.target.value as SkillStatus].label}”.`)}>
                          {Object.entries(SKILL_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      </label>
                    )}
                    <span className={`badge ${row.published ? 'badge--live' : ''}`}>{row.published ? 'Published' : 'Draft'}</span>
                    <div className="records__actions">
                      <button type="button" className="button button--ghost" disabled={busy} aria-label={`${row.published ? 'Unpublish' : 'Publish'} ${title}`} onClick={() => void run(() => updateRow(resource.table, row.id, { published: !row.published }), `${title} ${row.published ? 'unpublished' : 'published'}.`)}>
                        {row.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <Link to={row.id} className="icon-button" aria-label={`Edit ${title}`}><Pencil aria-hidden size={16} /></Link>
                      <button type="button" className="icon-button icon-button--danger" disabled={busy} onClick={() => setDoomed(row)} aria-label={`Delete ${title}`}><Trash2 aria-hidden size={16} /></button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      <Confirm
        open={doomed !== null}
        title={`Delete this ${resource.singular}?`}
        body={doomed ? `“${resource.title(doomed)}” and its uploaded images will be permanently removed. This can’t be undone.` : ''}
        confirmLabel="Delete permanently"
        busy={busy}
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          const target = doomed!
          void run(() => deleteRow(resource.table, target), `${resource.title(target)} deleted.`).then(() => setDoomed(null))
        }}
      />
    </>
  )
}

export function ResourceEditor({ resource }: { resource: Resource }) {
  const { id } = useParams()
  const { data: rows, isPending, error, refetch } = useRows(resource)
  const navigate = useNavigate()
  const refresh = useRefresh()
  const isNew = id === undefined

  if (isPending) return <Loading />
  if (error) return <Failure title="Couldn’t load this entry" message={describeError(error)} onRetry={() => void refetch()} />
  const row = isNew ? null : (rows.find((r) => r.id === id) ?? null)
  const back = <Link to={`/admin/${resource.key}`} className="back"><ArrowLeft aria-hidden size={16} /> All {resource.plural.toLowerCase()}</Link>
  if (!isNew && !row) return <>{back}<div className="blank"><p>This {resource.singular} doesn’t exist any more.</p></div></>

  return (
    <>
      {back}
      <div className="page-head">
        <h1>{row ? resource.title(row) : `New ${resource.singular}`}</h1>
        {row && <span className={`badge ${row.published ? 'badge--live' : ''}`}>{row.published ? 'Published' : 'Draft'}</span>}
      </div>
      <EntryForm
        key={id ?? 'new'}
        form={resource}
        row={row}
        publishable
        save={(values) => row
          ? updateRow(resource.table, row.id, values)
          : createRow(resource.table, { ...values, sort_order: Math.max(0, ...rows.map((r) => r.sort_order)) + 10 })}
        successMessage={(saved) => `${resource.title(saved as Row)} ${saved.published ? 'saved and published' : 'saved as a draft'}.`}
        onSaved={(saved) => {
          void refresh().then(() => { if (isNew) navigate(`/admin/${resource.key}/${String(saved.id)}`, { replace: true }) })
        }}
      />
    </>
  )
}
