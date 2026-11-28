import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { useCopy } from '../../hooks/useCopy'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useSite } from '../shell/PublicLayout'
import { contactLinks, handle } from './links'

function EmailCard({ email }: { email: string }) {
  const [state, copy] = useCopy(email)
  const Icon = state === 'copied' ? Check : Copy
  return (
    <>
      <button type="button" className="card" onClick={copy}>
        <span className="card__name">Work email</span>
        <span className="card__detail">{email}</span>
        <span className="card__action">
          <Icon aria-hidden size={16} />
          {state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed' : 'Click to copy'}
        </span>
      </button>
      <span className="sr-only" role="status">{state === 'copied' ? 'The email address is on your clipboard' : ''}</span>
    </>
  )
}

export function Contact() {
  const { profile, socials } = useSite()
  useDocumentTitle(`Contact — ${profile.name}`)

  return (
    <div className="page page--contact" tabIndex={0} role="region" aria-label="Contact">
      <header className="page__head">
        <p className="sticker">contact me</p>
        <h1>Come say <em>hi</em></h1>
      </header>
      <ul className="reach">
        {profile.email && <li><EmailCard email={profile.email} /></li>}
        {contactLinks(socials).map((link) => {
          const web = /^https?:/i.test(link.url)
          return (
            <li key={link.url}>
              <a className="card" href={link.url} {...(web ? { target: '_blank', rel: 'noreferrer noopener' } : {})}>
                <span className="card__name">{link.label}</span>
                <span className="card__detail">{handle(link.url)}</span>
                <span className="card__action">
                  <ArrowUpRight aria-hidden size={16} />
                  Open{web && <span className="sr-only"> in a new tab</span>}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
