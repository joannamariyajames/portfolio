import { Media } from '../../components/Media'
import { PhotoStrip } from '../../components/PhotoStrip'
import { artFor } from '../../components/Placeholder'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useSite } from '../shell/PublicLayout'

export function Interests() {
  const { hobbies, media, profile } = useSite()
  useDocumentTitle(`Interests — ${profile.name}`)

  return (
    <div className="page page--interests" tabIndex={0} role="region" aria-label="Interests">
      <header className="page__head">
        <p className="sticker">off duty</p>
        <h1>Away from the <em>keyboard</em></h1>
      </header>
      {hobbies.length === 0 ? (
        <p className="empty">Nothing here yet.</p>
      ) : (
        <ul className="bento">
          {hobbies.map((hobby) => {
            const [first, ...rest] = hobby.photos.filter((p) => media[p.path])
            return (
              <li key={hobby.id} className="tile">
                <figure>
                  <Media src={first && media[first.path]} alt={first?.alt ?? ''} art={artFor(hobby.title)} note="photo coming soon" eager />
                </figure>
                {hobby.kicker && <p className="mono">{hobby.kicker}</p>}
                <h2>{hobby.title}</h2>
                <p>{hobby.description}</p>
                {hobby.topics.length > 0 && <ul className="tags">{hobby.topics.map((t) => <li key={t}>{t}</li>)}</ul>}
                <PhotoStrip photos={rest} media={media} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
