import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { demoMode } from '../data'
import { IconBox, IconChart, IconHome, IconSettings, IconUsers } from '../ui/icons'

const TABS = [
  { to: '/', label: 'Home', icon: <IconHome />, end: true },
  { to: '/shipments', label: 'Shipments', icon: <IconBox /> },
  { to: '/clients', label: 'Clients', icon: <IconUsers /> },
  { to: '/stats', label: 'Stats', icon: <IconChart /> },
  { to: '/settings', label: 'Settings', icon: <IconSettings /> },
]

export function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="app">
      {demoMode && <div className="demo-banner">Demo mode: sample data only. Leave it in Settings.</div>}
      <Outlet />
      <nav className="tabbar" aria-label="Main">
        <ul>
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                <span className="tab-icon">{t.icon}</span>
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
