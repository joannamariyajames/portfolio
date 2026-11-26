import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

export function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <div className="status">
      <p className="sticker">404</p>
      <h1>Oops, <em>nothing here</em></h1>
      <p>There’s no page at this address.</p>
      <Link to="/" className="button">Take me home</Link>
    </div>
  )
}
