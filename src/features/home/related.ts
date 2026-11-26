import type { TimelineEntry } from '../../types/content'

const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9+#]/g, '')

/** Real connections only: milestones that list the skill by name. */
export function relatedTo(skill: string, timeline: TimelineEntry[]) {
  const wanted = key(skill)
  return timeline.filter((item) => item.technologies.some((t) => key(t) === wanted))
}
