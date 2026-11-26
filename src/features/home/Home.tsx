import { Emphasis } from '../../components/Emphasis'
import { PhotoStrip } from '../../components/PhotoStrip'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { SkyMap } from '../radar/SkyMap'
import { useSite } from '../shell/PublicLayout'
import { ContactLinks } from './ContactLinks'
import { Skills } from './Skills'

export function Home() {
  const { profile, socials, skills, timeline, media } = useSite()
  useDocumentTitle(`${profile.name} — ${profile.role_line}`)
  const portrait = profile.portrait_path ? media[profile.portrait_path] : undefined
  const paragraphs = profile.about_body.split(/\n\s*\n/).filter((p) => p.trim())

  return (
    <div className="home">
      <SkyMap />
      <div className="home__words" tabIndex={0} role="region" aria-label="About me">
        <div className="hello">
          {portrait && <img className="hello__photo" src={portrait} alt={profile.portrait_alt || `Portrait of ${profile.name}`} />}
          <p className="sticker">hey, i’m</p>
          <h1>{profile.name.split(/\s+/).map((word, i) => <span key={i}>{word} </span>)}</h1>
          <p className="hello__role">{profile.role_line}{profile.location && ` · ${profile.location}`}</p>
          <p className="hello__headline"><Emphasis text={profile.headline} /></p>
          <p className="hello__intro">{profile.intro}</p>
          <ContactLinks profile={profile} socials={socials} />
          {profile.closing_line && <p className="hello__closing">{profile.closing_line}</p>}
        </div>

        <div className="more">
          <section aria-labelledby="about-title">
            <h2 id="about-title">{profile.about_heading}</h2>
            {paragraphs.map((text, i) => <p key={i}>{text}</p>)}
            {profile.statements.length > 0 && <ul className="stamps">{profile.statements.map((s) => <li key={s}>{s}</li>)}</ul>}
            {profile.details.length > 0 && (
              <dl className="facts">
                {profile.details.map((d) => <div key={d.label}><dt className="mono">{d.label}</dt><dd>{d.value}</dd></div>)}
              </dl>
            )}
            <PhotoStrip photos={profile.gallery} media={media} />
          </section>
          <section aria-labelledby="skills-title">
            <h2 id="skills-title">What’s in the <em>kit</em></h2>
            <Skills skills={skills} timeline={timeline} />
          </section>
        </div>
      </div>
    </div>
  )
}
