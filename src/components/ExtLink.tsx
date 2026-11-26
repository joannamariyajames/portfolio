import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { isInternalPath, isSafeUrl } from '../lib/links'

/** Renders a link only when the target is safe; internal paths stay in the app. */
export function SmartLink({ url, className, children }: { url: string; className?: string; children: ReactNode }) {
  const content = <><span>{children}</span><ArrowUpRight aria-hidden size={16} /></>
  if (isInternalPath(url)) return <Link to={url} className={className}>{content}</Link>
  if (!isSafeUrl(url)) return null
  const web = /^https?:/i.test(url)
  return (
    <a href={url} className={className} {...(web ? { target: '_blank', rel: 'noreferrer noopener' } : {})}>
      {content}
      {web && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  )
}
