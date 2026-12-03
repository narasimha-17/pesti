import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { call } from '../lib/api'
import { useApp } from '../lib/store'
import { Avatar } from './ui'
import Icon, { Logo } from './Icon'

// Shell for the supplier panel. Same look as the admin panel, limited to the supplier's own store.
const NAV = [
  ['/supplier', 'Overview', 'grid', true],
  ['/supplier/products', 'Products', 'box'],
  ['/supplier/inventory', 'Inventory', 'flask'],
  ['/supplier/orders', 'Orders', 'truck'],
  ['/supplier/enquiries', 'Bulk enquiries', 'receipt'],
  ['/supplier/rentals', 'Rentals', 'tractor'],
  ['/supplier/reviews', 'Reviews', 'star'],
  ['/supplier/documents', 'Documents', 'shield'],
  ['/supplier/profile', 'Store profile', 'edit'],
]

export const useMyStore = () => {
  const { user } = useApp()
  // The user id keeps one supplier's cached data from showing to the next one who logs in.
  return useQuery({ queryKey: ['my-store', user.id], queryFn: () => call('/supplier/store'), retry: false })
}

export default function SupplierLayout() {
  const { user, logout } = useApp()
  const nav = useNavigate()
  const [wide, setWide] = useState(true)
  const store = useMyStore().data?.store
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <div className={`adm ${wide ? 'wide' : ''}`}>
      <aside className="adm-side" aria-label="Supplier navigation">
        <div className="adm-brand">
          <Link to="/supplier" aria-label="Supplier panel home"><Logo /></Link>
          <button className="adm-toggle" onClick={() => setWide(!wide)} aria-label={wide ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={wide}><Icon name="arrow" size={15} style={wide ? { transform: 'scaleX(-1)' } : undefined} /></button>
        </div>
        <nav>
          {NAV.filter(([to]) => to !== '/supplier/rentals' || store?.type === 'equipment').map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end} title={label} className={({ isActive }) => (isActive ? 'on' : '')}><Icon name={icon} size={20} /><span>{label}</span></NavLink>
          ))}
        </nav>
        <div className="adm-bottom">
          {store?.active && store.status === 'approved' && <Link to={`/store/${store.slug}`} title="View my storefront"><Icon name="eye" size={20} /><span>My storefront</span></Link>}
          <Link to="/shop" title="Go to the shop"><Icon name="home" size={20} /><span>Go to shop</span></Link>
          <button title="Log out" onClick={() => { logout(); nav('/') }}><Icon name="arrow" size={20} /><span>Log out</span></button>
        </div>
      </aside>

      <div className="adm-body">
        <header className="adm-top">
          <b>{store?.name || 'Supplier panel'}</b>
          <span className="adm-spacer" />
          <span className="adm-date">Today, {today}</span>
          <span className="adm-me"><Avatar name={user.name} gender={user.gender} className="pp-av" /><span><b>{user.name}</b><small>Supplier</small></span></span>
        </header>
        <main id="main" className="adm-main"><Outlet /></main>
      </div>
    </div>
  )
}
