import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { Avatar } from './ui'
import Icon, { Logo } from './Icon'

// Separate shell for the admin area: icon sidebar, top bar, routed pages. No storefront search, categories or cart.
export const ADMIN_NAV = [
  ['/admin', 'Dashboard', 'grid', true],
  ['/admin/orders', 'Orders', 'receipt'],
  ['/admin/rentals', 'Rentals', 'tractor'],
  ['/admin/market', 'Farm-to-Market', 'paddy'],
  ['/admin/suppliers', 'Suppliers', 'truck'],
  ['/admin/products', 'Products', 'box'],
  ['/admin/inventory', 'Inventory', 'flask'],
  ['/admin/coupons', 'Coupons', 'tag'],
  ['/admin/visits', 'Visit requests', 'pin'],
  ['/admin/feedback', 'Feedback', 'star'],
  ['/admin/users', 'Users & roles', 'user'],
]

export default function AdminLayout() {
  const { user, logout } = useApp()
  const nav = useNavigate()
  const [wide, setWide] = useState(() => localStorage.getItem('agm_admin_wide') === '1')
  const [q, setQ] = useState('')
  // Shared with the dashboard (same query key), so the bell costs nothing extra.
  const { data: stats } = useQuery({ queryKey: ['admin-stats', 'month'], queryFn: () => call('/admin/stats?range=month'), refetchInterval: 30000 })
  const awaiting = stats?.status_counts?.placed || 0
  const rentalsNew = stats?.rentals_new || 0
  const buyersPending = stats?.buyers_pending || 0
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const toggle = () => setWide((w) => { localStorage.setItem('agm_admin_wide', w ? '0' : '1'); return !w })
  const search = (e) => { e.preventDefault(); nav(`/admin/orders${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`) }

  return (
    <div className={`adm ${wide ? 'wide' : ''}`}>
      <aside className="adm-side" aria-label="Admin navigation">
        <div className="adm-brand">
          <Link to="/admin" aria-label="Lakshmi Agency admin"><Logo /></Link>
          <button className="adm-toggle" onClick={toggle} aria-label={wide ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={wide}><Icon name="arrow" size={15} style={wide ? { transform: 'scaleX(-1)' } : undefined} /></button>
        </div>
        <nav>
          {ADMIN_NAV.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end} title={label} className={({ isActive }) => (isActive ? 'on' : '')}>
              <Icon name={icon} size={20} /><span>{label}</span>
              {to === '/admin/orders' && awaiting > 0 && <em className="adm-dot" aria-label={`${awaiting} awaiting confirmation`}>{awaiting}</em>}
              {to === '/admin/market' && buyersPending > 0 && <em className="adm-dot" aria-label={`${buyersPending} buyers waiting for verification`}>{buyersPending}</em>}
              {to === '/admin/rentals' && rentalsNew > 0 && <em className="adm-dot" aria-label={`${rentalsNew} new rental requests`}>{rentalsNew}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="adm-bottom">
          <Link to="/shop" title="View store"><Icon name="home" size={20} /><span>View store</span></Link>
          <button title="Log out" onClick={() => { logout(); nav('/') }}><Icon name="arrow" size={20} /><span>Log out</span></button>
        </div>
      </aside>

      <div className="adm-body">
        <header className="adm-top">
          <form className="adm-search" onSubmit={search} role="search">
            <Icon name="search" size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search orders, customers…" aria-label="Search orders" />
          </form>
          <span className="adm-date">Today, {today}</span>
          <div className="adm-tools">
            <Link className="adm-ib" to="/admin/orders?status=placed" aria-label={`${awaiting} orders awaiting confirmation`} title="Orders awaiting confirmation">
              <Icon name="bell" size={19} />{awaiting > 0 && <i>{awaiting > 9 ? '9+' : awaiting}</i>}
            </Link>
            <span className="adm-me"><Avatar name={user?.name} gender={user?.gender} className="pp-av" /><span><b>{user?.name}</b><small>Admin</small></span></span>
          </div>
        </header>
        <main id="main" className="adm-main"><Outlet /></main>
      </div>
    </div>
  )
}
