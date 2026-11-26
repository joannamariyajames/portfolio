import { ExternalLink, Flag, LayoutDashboard, Link2, LogOut, Mountain, UserRound, Wrench } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth'

const NAV = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/timeline', 'Timeline', Flag],
  ['/admin/skills', 'Skills', Wrench],
  ['/admin/hobbies', 'Hobbies', Mountain],
  ['/admin/profile', 'About and contact', UserRound],
  ['/admin/links', 'Social links', Link2],
] as const

export function AdminLayout({ email }: { email: string }) {
  const { signOut } = useAuth()
  const { pathname } = useLocation()
  // Block body: newer browsers return a promise from scrollTo, which React would treat as a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="shell">
      <a className="skip" href="#admin-main">Skip to content</a>
      <aside className="sidebar">
        <p className="sidebar__brand">Joanna <span>admin</span></p>
        <nav aria-label="Admin">
          <ul>
            {NAV.map(([to, label, Icon]) => (
              <li key={to}><NavLink to={to} end={to === '/admin'}><Icon aria-hidden size={18} /><span>{label}</span></NavLink></li>
            ))}
          </ul>
        </nav>
        <div className="sidebar__foot">
          <a href="/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden size={16} /> View site</a>
          <button type="button" onClick={() => void signOut()}><LogOut aria-hidden size={16} /> Sign out</button>
          <p title={email}>{email}</p>
        </div>
      </aside>
      <main id="admin-main" tabIndex={-1} className="shell__main"><Outlet /></main>
    </div>
  )
}
