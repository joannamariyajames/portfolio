import { Check, Mail } from 'lucide-react'
import { SmartLink } from '../../components/ExtLink'
import { useCopy } from '../../hooks/useCopy'
import { isSafeUrl } from '../../lib/links'
import type { Profile, SocialLink } from '../../types/content'

/** Clicking the address copies it. */
function EmailPill({ email }: { email: string }) {
  const [state, copy] = useCopy(email)
  const Icon = state === 'copied' ? Check : Mail
  return (
    <>
      <button type="button" className="pill pill--main" onClick={copy} title="Click to copy">
        <Icon aria-hidden size={18} />
        {/* The address keeps its space, so the buttons beside it never jump. */}
        <span className="swap">
          <span className={state === 'idle' ? undefined : 'is-away'}><span className="sr-only">Copy email address </span>{email}</span>
          {state !== 'idle' && <span aria-hidden="true">{state === 'copied' ? 'Copied!' : 'Copy failed'}</span>}
        </span>
      </button>
      <span className="sr-only" role="status">{state === 'copied' ? 'The email address is on your clipboard' : state === 'failed' ? 'The address could not be copied' : ''}</span>
    </>
  )
}

export function ContactLinks({ profile, socials }: { profile: Profile; socials: SocialLink[] }) {
  const links = socials.filter((s) => isSafeUrl(s.url))
  return (
    <section className="contact" aria-labelledby="contact-title">
      <h2 id="contact-title" className="mono">Say hi</h2>
      {profile.email || links.length > 0 ? (
        <ul>
          {profile.email && <li><EmailPill email={profile.email} /></li>}
          {links.map((l) => <li key={l.id}><SmartLink url={l.url} className="pill">{l.label}</SmartLink></li>)}
        </ul>
      ) : (
        <p>Contact details are coming soon.</p>
      )}
    </section>
  )
}
