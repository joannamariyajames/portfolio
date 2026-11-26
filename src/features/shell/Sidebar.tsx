import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Dialog } from '../../components/Dialog'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { PAGES } from './pages'

const KEY = 'sidebar-collapsed'
const readCollapsed = () => {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

function Mark() {
  return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l3.2 9.2 9.8.5-7.7 6 2.7 9.5-8-5.4-8 5.4 2.7-9.500-7.7-6 9.800-.5z" /></svg>
}

function Links({ compact, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Pages">
      <ul>
        {PAGES.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end onClick={onNavigate} title={compact ? label : undefined}>
              <Icon aria-hidden size={20} />
              <span className={compact ? 'sr-only' : undefined}>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function Sidebar({ name }: { name: string }) {
  const narrow = useMediaQuery('(max-width: 860px)')
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [open, setOpen] = useState(false)
  const { key } = useLocation()
  useEffect(() => {
    setOpen(false)
  }, [key, narrow])

  const toggle = () => {
    setCollapsed(!collapsed)
    try { localStorage.setItem(KEY, collapsed ? '0' : '1') } catch { /* a preference only */ }
  }

  if (narrow) {
    return (
      <header className="topbar">
        <Link to="/" className="brand"><Mark /><span>{name}</span></Link>
        <button type="button" className="menu-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu aria-hidden size={20} /> Menu
        </button>
        <Dialog open={open} onClose={() => setOpen(false)} label="Menu" className="dialog--menu">
          <div className="rail rail--drawer">
            <p className="brand"><Mark /><span>{name}</span></p>
            <Links onNavigate={() => setOpen(false)} />
          </div>
        </Dialog>
      </header>
    )
  }

  return (
    <header className={`rail ${collapsed ? 'is-collapsed' : ''}`}>
      <Link to="/" className="brand" aria-label={`${name}, home`}><Mark />{!collapsed && <span>{name}</span>}</Link>
      <Links compact={collapsed} />
      <button type="button" className="rail__toggle" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
        {collapsed ? <PanelLeftOpen aria-hidden size={20} /> : <><PanelLeftClose aria-hidden size={20} /><span>Collapse</span></>}
      </button>
    </header>
  )
}
