import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { languages } from '../lib/i18n'
import SearchBox from './SearchBox'
import { Avatar } from './ui'
import Icon, { Logo } from './Icon'
import { photo } from '../lib/photos'
import WhatsAppButton, { SUPPORT_PHONE, SUPPORT_TEL } from './WhatsAppButton'
import PinPicker from './PinPicker'
import AiChatWidget from './AiChat'

// Each category-bar link has its own colour (used by the icon tile, hover wash and underline).
const tone = (c) => ({ '--c': c })

export default function Layout() {
  const { t, lang, setLang, cartCount, wish, user, logout } = useApp()
  const nav = useNavigate()
  const [dd, setDd] = useState(null)
  const ddRef = useRef(null)
  const ddRef2 = useRef(null)
  const { data: cats = [] } = useQuery({ queryKey: ['cats'], queryFn: api.categories })
  const { pathname, search } = useLocation()
  const here = pathname + search
  const [scrolled, setScrolled] = useState(false)
  const [far, setFar] = useState(false)
  const [p, setP] = useState(0)
  const [menu, setMenu] = useState(false)
  const [hotSlug, setHotSlug] = useState(null)
  const hot = cats.find((c) => c.slug === hotSlug) || cats[0]
  const megaRef = useRef(null)
  const guest = !user
  const isAdmin = user?.role === 'admin'

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { setMenu(false); setDd(null) }, [pathname, search])
  useEffect(() => {
    if (!dd) return undefined
    const close = (e) => { const r = dd === 'lang' ? ddRef.current : ddRef2.current; if (r && !r.contains(e.target)) setDd(null) }
    const esc = (e) => { if (e.key === 'Escape') setDd(null) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [dd])
  useEffect(() => {
    if (!menu) return undefined
    const close = (e) => { if (megaRef.current && !megaRef.current.contains(e.target)) setMenu(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menu])
  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight
        setScrolled(y > 8); setFar(y > 700); setP(max > 0 ? Math.min(y / max, 1) : 0)
      })
    }
    window.addEventListener('scroll', on, { passive: true })
    on()
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [])

  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <div className="utility">
        <div className="container">
          <span><Icon name="truck" size={15} /> Free delivery above <b>₹999</b></span>
          <span className="hide-m"><Icon name="shield" size={15} /> Genuine products from licensed brands</span>
          {!guest && <span className="hide-s"><Icon name="phone" size={15} /> <a href={SUPPORT_TEL}>Call +91 {SUPPORT_PHONE} (demo)</a></span>}
        </div>
      </div>
      {isAdmin && <div className="adm-preview" role="status"><Icon name="shield" size={15} /> You are previewing the store as admin. <Link to="/admin">Back to the admin panel</Link></div>}
      <header className={`header ${scrolled ? 'scrolled' : ''}`}>
        <div className="container header-row">
          <Link to="/shop" className="hb-brand" aria-label="KrishMitra store home"><img src="/img/krishmitra-mark.png" alt="" /><b>Krish<em>Mitra</em></b></Link>
          <SearchBox />
          <div className="hdr-actions">
            {!isAdmin && <PinPicker />}
            {guest ? (
              <>
                <Link to="/login" className="btn ghost sm hdr-login hdr-customer"><Icon name="user" size={16} /> Customer login</Link>
                <Link to="/register" className="btn sm hide-s">Sign up</Link>
              </>
            ) : (
              <>
                <div className="dd" ref={ddRef}>
                  <button className="hdr-ic" aria-haspopup="menu" aria-expanded={dd === 'lang'} aria-label="Language" onClick={() => setDd(dd === 'lang' ? null : 'lang')}><Icon name="globe" size={19} /><span className="lc">{lang.toUpperCase()}</span></button>
                  {dd === 'lang' && (
                    <div className="dd-panel" role="menu">
                      <span className="dd-title">Language</span>
                      {Object.entries(languages).map(([k, v]) => <button key={k} role="menuitemradio" aria-checked={lang === k} className={lang === k ? 'on' : ''} onClick={() => { setLang(k); setDd(null) }}>{v}{lang === k && <Icon name="check" size={16} />}</button>)}
                    </div>
                  )}
                </div>
                {!isAdmin && <Link className="icon-btn" to="/account?tab=wishlist"><Icon name="heart" size={22} />{wish.length > 0 && <span key={wish.length} className="count pop">{wish.length}</span>}<span className="lbl">{t('wishlist')}</span></Link>}
                {!isAdmin && <Link className="icon-btn cart-btn hide-m" to="/cart"><Icon name="cart" size={22} />{cartCount > 0 && <span key={cartCount} className="count pop">{cartCount}</span>}<span className="lbl">{t('cart')}</span></Link>}
                <div className="dd" ref={ddRef2}>
                  <button className="hdr-av hdr-me" aria-haspopup="menu" aria-expanded={dd === 'me'} aria-label="Account menu" onClick={() => setDd(dd === 'me' ? null : 'me')}><Avatar name={user.name} gender={user.gender} className="pp-av" /><span className="nm">{user.name.split(" ")[0]}</span><Icon name="chevron" size={15} /></button>
                  {dd === 'me' && (
                    <div className="dd-panel me" role="menu">
                      <div className="dd-user"><Avatar name={user.name} gender={user.gender} className="pp-av" /><div><b>{user.name}</b><small>{user.email}</small></div></div>
                      {!isAdmin && <><Link role="menuitem" to="/account"><Icon name="user" size={18} /> My account</Link>
                      <Link role="menuitem" to="/account?tab=orders"><Icon name="box" size={18} /> Orders</Link>
                      <Link role="menuitem" to="/account?tab=wishlist"><Icon name="heart" size={18} /> Wishlist</Link>
                      <Link role="menuitem" to="/requests"><Icon name="receipt" size={18} /> My requests</Link>
                      {user.role === 'customer' && <Link role="menuitem" to="/sell"><Icon name="plus" size={18} /> Sell on KrishMitra</Link>}
                      <Link role="menuitem" to="/account?tab=settings"><Icon name="sparkle" size={18} /> Settings</Link></>}
                      {user.role === 'supplier' && <Link role="menuitem" to="/supplier"><Icon name="home" size={18} /> My store panel</Link>}
                      {user.role === 'admin' && <Link role="menuitem" to="/admin"><Icon name="shield" size={18} /> Admin panel</Link>}
                      <button role="menuitem" className="out" onClick={() => { setDd(null); logout(); nav('/') }}><Icon name="arrow" size={18} /> Logout</button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <nav className="catnav guest" aria-label="Shop">
          <div className="container">
              <div className="mega" ref={megaRef}>
                <button className="mega-btn" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu(!menu)}><Icon name="grid" size={16} /> All categories <Icon name="chevron" size={16} className={menu ? 'flip' : ''} /></button>
                {menu && (
                  <div className="mega-panel mp2" role="menu">
                    <div className="mp-list">
                      <span className="mp-title">Shop by category</span>
                      {cats.map((c) => <Link key={c.slug} role="menuitem" className={c.slug === (hot?.slug || cats[0]?.slug) ? 'on' : ''} onMouseEnter={() => setHotSlug(c.slug)} onFocus={() => setHotSlug(c.slug)} to={`/products?category=${c.slug}`}><span className="mi"><Icon name={c.icon} size={18} /></span>{c.name}<Icon name="arrow" size={14} className="go" /></Link>)}
                    </div>
                    {hot && (
                      <Link to={`/products?category=${hot.slug}`} className="mp-feature" style={{ '--bg': photo(hot.slug) ? `url(${photo(hot.slug)})` : 'none' }}>
                        <span className="mp-tag">Featured</span>
                        <b>{hot.name}</b>
                        <span className="mp-cta">Shop {hot.name.toLowerCase()} <Icon name="arrow" size={16} /></span>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            {!guest && <Link style={tone('#b7791f')} className={pathname === '/crops' ? 'active' : ''} to="/crops"><Icon name="paddy" size={18} />{t('nav.shopByCrop')}</Link>}
            {!guest && <Link style={tone('#e11d48')} className={pathname === '/crop-assistant' ? 'active' : ''} to="/crop-assistant"><Icon name="pulse" size={18} />{t('nav.assistant')}</Link>}
            {!guest && <Link style={tone('#7c3aed')} className={pathname === '/crop-doctor' ? 'active' : ''} to="/crop-doctor"><Icon name="sparkle" size={18} />Crop Doctor<b className="nav-tag">AI</b></Link>}
            <Link style={tone('#16a34a')} className={pathname === '/nursery' ? 'active' : ''} to="/nursery"><Icon name="sprout" size={18} />Nursery</Link>
            <Link style={tone('#0891b2')} className={pathname.startsWith('/store') ? 'active' : ''} to="/stores"><Icon name="home" size={18} />Stores</Link>
            <Link style={tone('#15803d')} className={pathname === '/schemes' ? 'active' : ''} to="/schemes"><Icon name="shield" size={18} />Govt schemes</Link>
            <Link style={tone('#9a5b13')} className={pathname === '/rentals' ? 'active' : ''} to="/rentals"><Icon name="tractor" size={18} />Rentals</Link>
            <Link style={tone('#db2777')} className={here === '/products?sort=discount' ? 'active' : ''} to="/products?sort=discount"><Icon name="tag" size={18} />Deals<b className="nav-tag pulse" aria-hidden="true">%</b></Link>
            <Link style={tone('#0d9488')} className={here === '/products?flag=new' ? 'active' : ''} to="/products?flag=new"><Icon name="bell" size={18} />New arrivals</Link>
            <Link style={tone('#ea580c')} className={here === '/products?flag=best' ? 'active' : ''} to="/products?flag=best"><Icon name="flame" size={18} />Best sellers</Link>
            {!guest && !isAdmin && <Link style={tone('#4f46e5')} className={pathname === '/market' ? 'active' : ''} to="/market"><Icon name="box" size={18} />Farm-to-Market</Link>}
            {!guest && <Link style={tone('#2563eb')} className={pathname === '/learn' ? 'active' : ''} to="/learn"><Icon name="book" size={18} />{t('nav.learn')}</Link>}
          </div>
        </nav>
        <div className="progress" style={{ '--p': p }} aria-hidden="true" />
      </header>

      <main id="main"><div key={pathname} className="page"><Outlet /></div></main>

      <footer className="footer">
        <div className="container">
          <div className="cols">
            <div>
              <Logo light />
              <p style={{ maxWidth: 320 }}>Farm inputs delivered to your doorstep. Genuine brands, clear safety information and farmer-first support in every language.</p>
              <p style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="headset" size={18} /> <span>Call or WhatsApp support, 7 days: <a href={SUPPORT_TEL}>+91 {SUPPORT_PHONE}</a></span></p>
            </div>
            <div><h4>Shop</h4>{cats.slice(0, 6).map((c) => <Link key={c.slug} to={`/products?category=${c.slug}`}>{c.name}</Link>)}<Link to="/rentals">Equipment rental</Link><Link to="/stores">Supplier stores</Link><Link to="/schemes">Government schemes</Link></div>
            <div><h4>Help</h4><Link to="/learn">Farmer education</Link>{!guest && <Link to="/crop-doctor">AI Crop Doctor</Link>}{!guest && <Link to="/ask-ai">Ask KrishMitra AI</Link>}{!guest && <Link to="/crop-assistant">Crop Health Assistant</Link>}<Link to={guest ? "/login?next=/account" : "/account"}>Track order</Link><Link to={guest ? "/login?next=/account" : "/account"}>Returns & refunds</Link></div>
            <div><h4>Company</h4><a href="#main">About us</a><a href="#main">Licences & compliance</a><a href="#main">Privacy policy</a><Link to="/credits">Photo credits</Link>{isAdmin && <Link to="/admin">Admin</Link>}</div>
          </div>
          <div className="copy">© 2026 Lakshmi Agency demo. Crop-protection products must be used as per the label and local regulations. Content here is educational and not a substitute for advice from your agriculture officer.</div>
        </div>
      </footer>

      <button className={`totop ${far ? 'show' : ''} ${guest ? '' : 'above-ai'}`} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg></button>
      {guest ? <WhatsAppButton /> : <AiChatWidget />}

      <nav className="tabbar" aria-label="Quick navigation">
        <NavLink to="/shop" end><Icon name="home" size={22} /><span>Shop</span></NavLink>
        {guest ? <NavLink to="/products" end><Icon name="grid" size={22} /><span>Browse</span></NavLink> : <NavLink to="/crops"><Icon name="paddy" size={22} /><span>Crops</span></NavLink>}
        {!guest && <NavLink to="/crop-assistant"><Icon name="pulse" size={22} /><span>Health</span></NavLink>}
        {!guest && !isAdmin && <NavLink to="/cart"><Icon name="cart" size={22} />{cartCount > 0 && <b key={cartCount} className="count pop">{cartCount}</b>}<span>Cart</span></NavLink>}
        <NavLink to={guest ? '/login' : isAdmin ? '/admin' : '/account'}><Icon name={isAdmin ? 'shield' : 'user'} size={22} /><span>{guest ? 'Login' : isAdmin ? 'Admin' : 'Account'}</span></NavLink>
      </nav>
    </>
  )
}
