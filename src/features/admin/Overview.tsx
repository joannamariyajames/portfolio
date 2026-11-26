import { useQueries, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Failure, Loading } from '../../components/Status'
import { describeError, getProfile, listRows } from './api'
import { resources } from './resources'

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function Overview() {
  const lists = useQueries({
    queries: resources.map((r) => ({ queryKey: ['admin', r.table], queryFn: () => listRows(r.table) })),
  })
  const profile = useQuery({ queryKey: ['admin', 'profile'], queryFn: getProfile })

  const failed = lists.find((q) => q.error)?.error ?? profile.error
  if (failed) return <Failure title="Couldn’t load the overview" message={describeError(failed)} onRetry={() => { lists.forEach((q) => void q.refetch()); void profile.refetch() }} />
  if (profile.isPending || lists.some((q) => q.isPending)) return <Loading label="Loading the overview" />

  const data = resources.map((resource, i) => ({ resource, rows: lists[i].data ?? [] }))
  const recent = data
    .flatMap(({ resource, rows }) => rows.map((row) => ({ resource, row })))
    .sort((a, b) => b.row.updated_at.localeCompare(a.row.updated_at))
    .slice(0, 8)

  const rowsOf = (table: string) => data.find((d) => d.resource.table === table)!.rows
  const todo: { to: string; text: string }[] = []
  if (!profile.data || profile.data.name === 'Your Name') todo.push({ to: 'profile', text: 'Add your name' })
  if (!profile.data?.portrait_path) todo.push({ to: 'profile', text: 'Upload a profile photograph' })
  if (!profile.data?.email) todo.push({ to: 'profile', text: 'Add a contact email' })
  if (!rowsOf('social_links').some((r) => r.published)) todo.push({ to: 'links/new', text: 'Publish your LinkedIn and GitHub links' })
  for (const row of rowsOf('timeline_entries').filter((r) => !r.year)) todo.push({ to: `timeline/${row.id}`, text: `Date the milestone “${row.title}”` })
  if (rowsOf('skills').some((r) => r.status === 'worked')) todo.push({ to: 'skills', text: 'Mark skills as comfortable, learning or experimented' })
  for (const row of rowsOf('hobbies').filter((r) => !(r.photos as unknown[]).length)) todo.push({ to: `hobbies/${row.id}`, text: `Add photos to ${row.title}` })

  return (
    <>
      <div className="page-head">
        <h1>Overview</h1>
        <Link to="timeline/new" className="button"><Plus aria-hidden size={18} /> Add milestone</Link>
        <Link to="hobbies/new" className="button button--ghost"><Plus aria-hidden size={18} /> Add hobby</Link>
      </div>
      <ul className="tallies">
        {data.map(({ resource, rows }) => {
          const live = rows.filter((r) => r.published).length
          return (
            <li key={resource.key}>
              <Link to={resource.key}>
                <span>{resource.plural}</span>
                <strong>{live}</strong>
                <span>published · {rows.length - live} draft{rows.length - live === 1 ? '' : 's'}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="columns">
        <section aria-labelledby="recent">
          <h2 id="recent">Recent updates</h2>
          {recent.length === 0 ? <p className="blank">Nothing has been added yet.</p> : (
            <ul className="feed">
              {recent.map(({ resource, row }) => (
                <li key={row.id}>
                  <Link to={`${resource.key}/${row.id}`}>{resource.title(row)}</Link>
                  <span>{resource.singular} · {row.published ? 'published' : 'draft'} · <time dateTime={row.updated_at}>{when.format(new Date(row.updated_at))}</time></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="todo">
          <h2 id="todo">Still to fill in</h2>
          {todo.length === 0 ? <p className="blank">Everything has the basics.</p> : (
            <ul className="feed">{todo.map((item) => <li key={item.text}><Link to={item.to}>{item.text}</Link></li>)}</ul>
          )}
        </section>
      </div>
    </>
  )
}
