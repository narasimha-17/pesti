import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { inr } from '../lib/api'
import { useApp } from '../lib/store'
import { NURSERY_CATS, NURSERY_DISTRICTS, PLANTS, PLANT_TYPES, plantImage, toCartProduct } from '../data/nursery'
import { Field, Modal } from '../components/ui'
import { WHATSAPP_NUMBER } from '../components/WhatsAppButton'
import CallOption from '../components/CallOption'
import Icon from '../components/Icon'
import './nursery.css'

const PAGE = 12
const SORTS = [['popular', 'Popularity'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Rating']]
const MAX_PRICE = 150
const catName = (slug) => NURSERY_CATS.find((c) => c.slug === slug)?.name || slug

// ---------- Hero: rows of saplings in black nursery bags ----------
function HeroPlants() {
  const rows = [{ y: 150, s: 1, n: 11, x0: 20, dx: 78 }, { y: 205, s: 1.25, n: 9, x0: 0, dx: 96 }]
  return (
    <svg className="ny-hero-art" viewBox="0 0 800 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="nyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4d7a2a" stopOpacity="0" /><stop offset="1" stopColor="#0b2a1c" stopOpacity=".55" /></linearGradient>
        <linearGradient id="nyl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fd24a" /><stop offset="1" stopColor="#2f8a2f" /></linearGradient>
      </defs>
      <rect width="800" height="300" fill="url(#nyg)" />
      {rows.map((r, ri) => Array.from({ length: r.n }, (_, i) => {
        const x = r.x0 + i * r.dx + (ri ? 30 : 0)
        const k = r.s
        return (
          <g key={`${ri}-${i}`} transform={`translate(${x} ${r.y}) scale(${k})`}>
            <path d="M-20 70h40l-5 52h-30z" fill="#171b18" />
            <ellipse cx="0" cy="70" rx="20" ry="5" fill="#4a3320" />
            <path d="M0 68V28" stroke="#3a7a2a" strokeWidth="3" />
            {[[-24, 22, -28], [24, 20, 28], [-18, 36, -20], [18, 38, 20], [0, 8, 0]].map(([dx, dy, rot], j) => (
              <path key={j} transform={`translate(${dx / 3} ${dy}) rotate(${rot})`} d="M0 0C-8 -10 -6 -30 0 -40C6 -30 8 -10 0 0z" fill="url(#nyl)" />
            ))}
          </g>
        )
      }))}
    </svg>
  )
}

// ---------- Plant card ----------
function PlantCard({ p }) {
  const { addToCart, wish, toggleWish, toast } = useApp()
  const [qty, setQty] = useState(p.minQty)
  const inWish = wish.includes(p.id)
  const clamp = (n) => Math.max(p.minQty, Math.min(p.stock, Number.isFinite(n) ? n : p.minQty))
  const add = () => {
    const prod = toCartProduct(p)
    addToCart(prod, prod.variants[0], qty)
  }
  return (
    <article className="ny-card">
      <div className="ny-img">
        <img src={p.image} alt={p.name} loading="lazy" />
        {p.badge && <span className={`ny-badge ${p.badge.toLowerCase().replace(/\s+/g, '-')}`}>{p.badge}</span>}
        <button className="ny-heart" onClick={() => { toggleWish(p.id); toast(inWish ? 'Removed from wishlist' : 'Saved to wishlist') }} aria-label={inWish ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={inWish}><Icon name="heart" size={17} fill={inWish} /></button>
      </div>
      <div className="ny-body">
        <h3>{p.name}</h3>
        <p className="ny-tag">{p.tagline}</p>
        <div className="ny-rate"><Icon name="star" size={14} fill /><b>{p.rating}</b><span>({p.reviews >= 1000 ? `${(p.reviews / 1000).toFixed(1)}k` : p.reviews} reviews)</span></div>
        <div className="ny-from"><Icon name="pin" size={13} /> {p.nursery}, {p.district}</div>
        <div className="ny-price"><b>{inr(p.price)}</b><span>/ Plant</span>{p.mrp > p.price && <s>{inr(p.mrp)}</s>}</div>
        <div className="ny-min">Min. order {p.minQty.toLocaleString('en-IN')} plants · {inr(p.price * qty)} for {qty.toLocaleString('en-IN')}</div>
        <div className="ny-buy">
          <div className="ny-step" role="group" aria-label={`Quantity of ${p.name}`}>
            <button onClick={() => setQty(clamp(qty - p.step))} disabled={qty <= p.minQty} aria-label="Decrease quantity"><Icon name="minus" size={14} /></button>
            <input inputMode="numeric" value={qty} aria-label="Number of plants" onChange={(e) => setQty(Number(e.target.value.replace(/\D/g, '')) || 0)} onBlur={() => setQty(clamp(qty))} />
            <button onClick={() => setQty(clamp(qty + p.step))} disabled={qty >= p.stock} aria-label="Increase quantity"><Icon name="plus" size={14} /></button>
          </div>
          <button className="ny-btn" onClick={add}>Add to Cart</button>
        </div>
      </div>
    </article>
  )
}

// ---------- Bulk order request: sends the details to the support WhatsApp ----------
function QuoteModal({ onClose }) {
  const { user, toast } = useApp()
  const [f, setF] = useState({ plant: PLANTS[0].name, qty: '', district: user?.address?.district || '', name: user?.name || '', phone: user?.phone || '' })
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = (e) => {
    e.preventDefault()
    const x = {}
    if (!/^\d+$/.test(f.qty) || Number(f.qty) < 50) x.qty = 'Enter at least 50 plants'
    if (f.name.trim().length < 2) x.name = 'Enter your name'
    if (!/^[6-9]\d{9}$/.test(f.phone)) x.phone = 'Enter a valid 10-digit mobile number'
    if (f.district.trim().length < 2) x.district = 'Enter your district'
    setErr(x)
    if (Object.keys(x).length) return
    const msg = `Hi, I would like a quote for ${Number(f.qty).toLocaleString('en-IN')} × ${f.plant} delivered to ${f.district}. Name: ${f.name.trim()}, mobile: ${f.phone}.`
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener')
    toast('Opening WhatsApp with your quote request')
    onClose()
  }
  return (
    <Modal onClose={onClose} label="Bulk order request">
      <h3 style={{ marginTop: 0 }}>Request a bulk quote</h3>
      <p className="muted" style={{ marginTop: -6 }}>Tell us what you need. We send this to our nursery desk on WhatsApp and they reply with prices from verified nurseries.</p>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Plant"><select value={f.plant} onChange={set('plant')}>{PLANTS.map((p) => <option key={p.id}>{p.name}</option>)}</select></Field>
        <div className="two">
          <Field label="How many plants?" error={err.qty}><input inputMode="numeric" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value.replace(/\D/g, '') })} placeholder="e.g. 2000" /></Field>
          <Field label="Delivery district" error={err.district}><input value={f.district} onChange={set('district')} /></Field>
        </div>
        <div className="two">
          <Field label="Your name" error={err.name}><input value={f.name} onChange={set('name')} autoComplete="name" /></Field>
          <Field label="Mobile" error={err.phone}><input inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} autoComplete="tel" /></Field>
        </div>
        <button className="ny-btn wide" type="submit">Send on WhatsApp</button>
      </form>
      <CallOption title="Prefer to order by phone?" />
    </Modal>
  )
}

const Check = ({ on, onChange, children }) => (
  <label className={`ny-check ${on ? 'on' : ''}`}><input type="checkbox" checked={on} onChange={onChange} /><i>{on && <Icon name="check" size={12} />}</i><span>{children}</span></label>
)

export default function Nursery() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const cat = params.get('category') || ''
  const [types, setTypes] = useState([])
  const [cats, setCats] = useState(cat ? [cat] : [])
  const [min, setMin] = useState('')
  const [max, setMax] = useState(MAX_PRICE)
  const [district, setDistrict] = useState('')
  const [sort, setSort] = useState('popular')
  const [shown, setShown] = useState(PAGE)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [quote, setQuote] = useState(false)
  const gridRef = useRef(null)
  useEffect(() => { setCats(cat ? [cat] : []) }, [cat]) // follow ?category= when it changes (e.g. from the nav)

  // The category tiles and the URL (?category=) share one source of truth: the `cats` filter.
  const pickCat = (slug) => { setCats(slug ? (cats.length === 1 && cats[0] === slug ? [] : [slug]) : []); setShown(PAGE) }
  const toggle = (list, setList, v) => { setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]); setShown(PAGE) }
  const setQ = (v) => { const n = new URLSearchParams(params); if (v) n.set('q', v); else n.delete('q'); setParams(n, { replace: true }); setShown(PAGE) }
  const reset = () => { setTypes([]); setCats([]); setMin(''); setMax(MAX_PRICE); setDistrict(''); setQ(''); setShown(PAGE) }

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    let r = PLANTS.filter((p) => {
      if (types.length && !types.includes(p.type)) return false
      if (cats.length && !cats.includes(p.category)) return false
      if (district && p.district !== district) return false
      if (min !== '' && p.price < Number(min)) return false
      if (Number(max) < MAX_PRICE && p.price > Number(max)) return false
      if (s && !`${p.name} ${p.tagline} ${p.nursery} ${p.district} ${catName(p.category)}`.toLowerCase().includes(s)) return false
      return true
    })
    const key = { popular: (p) => -p.reviews, price_asc: (p) => p.price, price_desc: (p) => -p.price, rating: (p) => -p.rating }[sort]
    return [...r].sort((a, b) => key(a) - key(b))
  }, [q, types, cats, min, max, district, sort])

  const nurseries = new Set(PLANTS.map((p) => p.nursery)).size
  const active = types.length + cats.length + (district ? 1 : 0) + (min !== '' ? 1 : 0) + (Number(max) < MAX_PRICE ? 1 : 0)
  const goGrid = () => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="ny container">
      <section className="ny-hero">
        <HeroPlants />
        <div className="ny-hero-copy">
          <span className="ny-pill"><Icon name="sprout" size={16} /> KrishMitra Nursery</span>
          <h1>Premium Plants &amp; Saplings<br />for a Greener Tomorrow</h1>
          <p>Buy quality plants in bulk from verified nurseries</p>
          <ul className="ny-ticks"><li><Icon name="check" size={14} /> Bulk Orders</li><li><Icon name="check" size={14} /> Verified Nurseries</li><li><Icon name="check" size={14} /> Doorstep Delivery</li></ul>
          <button className="ny-btn dark" onClick={goGrid}>Explore Nursery <Icon name="arrow" size={16} /></button>
        </div>
        <div className="ny-script" aria-hidden="true">Grow More…<br />Grow Better…</div>
      </section>

      <section className="ny-cats" aria-label="Plant categories">
        {NURSERY_CATS.map((c) => (
          <button key={c.slug} className={cats.length === 1 && cats[0] === c.slug ? 'on' : ''} onClick={() => { pickCat(c.slug); goGrid() }} aria-pressed={cats.includes(c.slug)}>
            <img src={plantImage(c.image)} alt="" loading="lazy" />
            <b>{c.name}</b><small>{c.sub}</small>
          </button>
        ))}
        <button className="all" onClick={() => { pickCat(''); goGrid() }}><span className="ny-grid-ic"><Icon name="grid" size={26} /></span><b>View All Categories</b><Icon name="arrow" size={15} /></button>
      </section>

      <div className="ny-layout" ref={gridRef}>
        <aside className={`ny-filters ${filtersOpen ? 'open' : ''}`} aria-label="Filter results">
          <h2><Icon name="filter" size={19} /> Filter Results {active > 0 && <button className="ny-clear" onClick={reset}>Clear ({active})</button>}</h2>
          <fieldset><legend>Plant Type</legend>{PLANT_TYPES.map((t) => <Check key={t} on={types.includes(t)} onChange={() => toggle(types, setTypes, t)}>{t}</Check>)}</fieldset>
          <fieldset><legend>Category</legend>{NURSERY_CATS.map((c) => <Check key={c.slug} on={cats.includes(c.slug)} onChange={() => toggle(cats, setCats, c.slug)}>{c.name}</Check>)}</fieldset>
          <fieldset>
            <legend>Price Range (₹ per plant)</legend>
            <input type="range" min="0" max={MAX_PRICE} step="1" value={max} onChange={(e) => { setMax(Number(e.target.value)); setShown(PAGE) }} aria-label="Maximum price" className="ny-range" style={{ '--p': `${(max / MAX_PRICE) * 100}%` }} />
            <div className="ny-price-in">
              <label><span>₹</span><input inputMode="numeric" placeholder="0" value={min} aria-label="Minimum price" onChange={(e) => { setMin(e.target.value.replace(/\D/g, '')); setShown(PAGE) }} /></label>
              <label><span>₹</span><input inputMode="numeric" value={Number(max) >= MAX_PRICE ? `${MAX_PRICE}+` : max} aria-label="Maximum price" onChange={(e) => { const v = Number(e.target.value.replace(/\D/g, '')); setMax(Math.min(v, MAX_PRICE)); setShown(PAGE) }} /></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Nursery Location</legend>
            <select value={district} onChange={(e) => { setDistrict(e.target.value); setShown(PAGE) }} aria-label="Nursery district"><option value="">All Districts</option>{NURSERY_DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select>
          </fieldset>
        </aside>

        <section className="ny-main" aria-live="polite">
          <div className="ny-bar">
            <button className="ny-filter-btn" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><Icon name="filter" size={16} /> Filters{active > 0 && ` (${active})`}</button>
            <label className="ny-search"><Icon name="search" size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plants, nurseries…" aria-label="Search plants and nurseries" /></label>
            <span className="ny-count">{list.length === 0 ? 'No plants found' : `Showing 1–${Math.min(shown, list.length)} of ${list.length} plants`}</span>
            <label className="ny-sort">Sort by: <select value={sort} onChange={(e) => setSort(e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          {list.length === 0 ? (
            <div className="ny-empty"><Icon name="sprout" size={34} /><h3>No plants match these filters</h3><p>Try a wider price range or another district.</p><button className="ny-btn" onClick={reset}>Clear all filters</button></div>
          ) : (
            <>
              <div className="ny-grid">{list.slice(0, shown).map((p) => <PlantCard key={p.id} p={p} />)}</div>
              {shown < list.length && <div className="ny-more"><button className="ny-btn ghost" onClick={() => setShown(shown + PAGE)}>Show more plants ({list.length - shown} left)</button></div>}
            </>
          )}
        </section>

        <aside className="ny-side">
          <div className="ny-quote">
            <h3><Icon name="sprout" size={26} /> Bulk Order Request</h3>
            <p>Need large quantity of plants? Get custom quotes from nurseries.</p>
            <button className="ny-btn outline" onClick={() => setQuote(true)}>Request a Quote <Icon name="arrow" size={15} /></button>
            <img src="/img/plants/neem-sapling.svg" alt="" />
            <ul><li><Icon name="check" size={13} /> Best Prices</li><li><Icon name="check" size={13} /> Quality Assured</li><li><Icon name="check" size={13} /> Timely Delivery</li></ul>
          </div>
        </aside>
      </div>

      <section className="ny-trust" aria-label="Why buy here">
        <div><span><Icon name="shield" size={26} /></span><b>Verified Nurseries</b><small>{nurseries} trusted sellers</small></div>
        <div><span><Icon name="truck" size={26} /></span><b>Fast &amp; Safe Delivery</b><small>Across Andhra Pradesh &amp; Telangana</small></div>
        <div><span><Icon name="leaf" size={26} /></span><b>Quality Guarantee</b><small>Healthy, true-to-type plants</small></div>
        <div><span><Icon name="headset" size={26} /></span><b>Expert Support</b><small>We're here to help</small></div>
        <Link to="/learn" className="ny-trust-cta"><b>Together for<br />a Greener India</b><small>Planting guides <Icon name="arrow" size={13} /></small></Link>
      </section>
      <p className="ny-note">Sample listings for demonstration. Prices are per plant for the minimum order shown and may vary by nursery, season and delivery distance.</p>

      {quote && <QuoteModal onClose={() => setQuote(false)} />}
    </div>
  )
}
