import { Check, Copy, Mail } from 'lucide-react'
import { useState } from 'react'
import { SmartLink } from '../../components/ExtLink'
import { isSafeUrl } from '../../lib/links'
import type { Profile, SocialLink } from '../../types/content'

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
    window.setTimeout(() => setState('idle'), 2500)
  }
  return (
    <>
      <button type="button" className="pill" onClick={copy}>
        {state === 'copied' ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}
        <span>{state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed' : 'Copy email'}</span>
      </button>
      <span className="sr-only" role="status">{state === 'copied' ? 'The email address is on your clipboard' : ''}</span>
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
          {profile.email && (
            <>
              <li><a className="pill pill--main" href={`mailto:${profile.email}`}><Mail aria-hidden size={18} /><span>{profile.email}</span></a></li>
              <li><CopyButton text={profile.email} /></li>
            </>
          )}
          {links.map((l) => <li key={l.id}><SmartLink url={l.url} className="pill">{l.label}</SmartLink></li>)}
        </ul>
      ) : (
        <p>Contact details are coming soon.</p>
      )}
    </section>
  )
}
