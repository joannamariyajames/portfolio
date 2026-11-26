import { useState } from 'react'
import { Link } from 'react-router-dom'
import { unique } from '../../lib/sort'
import { SKILL_STATUSES, type Skill, type SkillStatus, type TimelineEntry } from '../../types/content'
import { relatedTo } from './related'

export function StatusMark({ status }: { status: SkillStatus }) {
  return <span className={`mark mark--${status}`} aria-hidden="true" />
}

export function Skills({ skills, timeline }: { skills: Skill[]; timeline: TimelineEntry[] }) {
  const [filter, setFilter] = useState<SkillStatus | 'all'>('all')
  const [selected, setSelected] = useState<string | null>(null)
  if (!skills.length) return <p className="empty">No skills have been published yet.</p>

  const statuses = (Object.keys(SKILL_STATUSES) as SkillStatus[]).filter((s) => skills.some((k) => k.status === s))
  const current = filter !== 'all' && statuses.includes(filter) ? filter : 'all'

  return (
    <div className="skills">
      <div className="chips" role="group" aria-label="Highlight skills by how well I know them">
        <button type="button" className="chip" aria-pressed={current === 'all'} onClick={() => setFilter('all')}>Everything</button>
        {statuses.map((status) => (
          <button key={status} type="button" className="chip" aria-pressed={current === status} onClick={() => setFilter(status)}>
            <StatusMark status={status} />{SKILL_STATUSES[status].label}
          </button>
        ))}
      </div>
      {unique(skills.map((s) => s.group_name)).map((group) => {
        const list = skills.filter((s) => s.group_name === group)
        const chosen = list.find((s) => s.id === selected)
        return (
          <div key={group} className="bay">
            <h3 className="mono">{group}</h3>
            <ul>
              {list.map((skill) => {
                const classes = `skill ${current !== 'all' && skill.status !== current ? 'is-dim' : ''}`
                const content = <><StatusMark status={skill.status} /><span>{skill.name}</span><span className="sr-only">, {SKILL_STATUSES[skill.status].label}</span></>
                // Only skills with something to say are buttons.
                const hasMore = Boolean(skill.note) || relatedTo(skill.name, timeline).length > 0
                return (
                  <li key={skill.id}>
                    {hasMore ? (
                      <button type="button" className={`${classes} skill--more`} aria-expanded={selected === skill.id} onClick={() => setSelected(selected === skill.id ? null : skill.id)}>{content}</button>
                    ) : (
                      <span className={classes}>{content}</span>
                    )}
                  </li>
                )
              })}
            </ul>
            <div aria-live="polite">
              {chosen && (
                <div className="bay__context">
                  <p className="mono">{chosen.name}</p>
                  {chosen.note && <p>{chosen.note}</p>}
                  {relatedTo(chosen.name, timeline).map((m) => <p key={m.id}><Link to={`/journey?milestone=${m.id}`}>{m.title}</Link></p>)}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
