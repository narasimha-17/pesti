// Public supplier storefronts. One set of components renders every store from its data; the supplier's type
// (agri shop, nursery, equipment provider) decides the tabs, product details and actions.
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, disc, inr, minVariant } from '../lib/api'
import { useApp } from '../lib/store'
import { Empty, Skeletons, Stars } from '../components/ui'
import Icon, { ProductArt } from '../components/Icon'
import { WhatsAppIcon } from '../components/WhatsAppButton'
import { BulkEnquiryModal, ComplaintModal, RentalModal, StoreReviews } from '../components/StoreExtras'
import './store.css'

export const STORE_TYPES = { shop: 'Agricultural shop', nursery: 'Nursery', equipment: 'Equipment provider' }
const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
const isOrganic = (p) => p.organic || p.category === 'bio-pesticides'
const inCat = (...cats) => (p) => cats.includes(p.category)
const plant = (t) => (p) => p.category === 'nursery-plants' && p.plantType === t
const TABS = {
  shop: [
    ['seeds', 'Seeds', inCat('seeds')],
    ['fertilizers', 'Fertilizers', inCat('fertilizers', 'micronutrients', 'growth-promoters')],
    ['protection', 'Crop Protection', inCat('insecticides', 'fungicides', 'herbicides', 'crop-protection', 'bio-pesticides')],
    ['tools', 'Farm Tools', inCat('farm-equipment', 'sprayers', 'accessories')],
    ['organic', 'Organic Products', isOrganic],
  ],
  nursery: [
    ['fruit', 'Fruit Plants', plant('fruit')],
    ['vegetable', 'Vegetable Seedlings', plant('vegetable')],
    ['flowering', 'Flowering Plants', plant('flowering')],
    ['indoor', 'Indoor Plants', plant('indoor')],
    ['supplies', 'Supplies', (p) => p.category !== 'nursery-plants'],
  ],
  equipment: [
    ['sale', 'Equipment for sale', inCat('farm-equipment')],
    ['sprayers', 'Sprayers', inCat('sprayers')],
    ['accessories', 'Accessories', inCat('accessories')],
  ],
}
const SORTS = { popular: 'Most popular', price_asc: 'Price: low to high', price_desc: 'Price: high to low', rating: 'Highest rated' }
const PER_PAGE = 9

function Logo({ store, className = '' }) {
  return store.logo
    ? <img className={`sf-logo ${className}`} src={store.logo} alt={`${store.name} logo`} />
    : <span className={`sf-logo ${className}`} aria-hidden="true">{initials(store.name)}</span>
}

const Verified = ({ store }) => (
  <>
    {store.verified && <span className="sf-badge ok"><Icon name="shield" size={13} /> Verified seller</span>}
    {store.accreditation && <span className="sf-badge ok"><Icon name="sprout" size={13} /> Government accredited nursery</span>}
    {store.featured && <span className="sf-badge gold"><Icon name="star" size={13} fill /> Featured</span>}
    {store.demo && <span className="sf-badge">Demo store</span>}
  </>
)

// ---------- directory ----------
export default function Stores() {
  const { user } = useApp()
  const { data: stores = [], isLoading, error } = useQuery({ queryKey: ['stores'], queryFn: () => call('/stores') })
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { document.title = 'Supplier stores – KrishMitra' }, [])
  const shown = stores.filter((s) => (!type || s.type === type) && `${s.name} ${s.district} ${s.state}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="sf container">
      <header className="sf-dir-head">
        <div><h1>Supplier stores</h1><p>Buy from local agri shops, nurseries and equipment providers.</p></div>
        {(!user || user.role === 'customer') && <Link className="sf-btn" to="/sell"><Icon name="plus" size={16} /> Sell on KrishMitra</Link>}
      </header>
      <div className="sf-tools">
        <label className="sf-search"><Icon name="search" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by store or place…" aria-label="Search stores" /></label>
        <div className="sf-tabs">{[['', 'All'], ...Object.entries(STORE_TYPES)].map(([k, label]) => <button key={k || 'all'} aria-pressed={type === k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{label}</button>)}</div>
      </div>
      {isLoading && <Skeletons n={4} />}
      {error && <Empty icon="warn" title="Could not load stores">{error.message}</Empty>}
      {!isLoading && !error && !shown.length && <Empty icon="box" title={stores.length ? 'No stores match' : 'No supplier stores yet'}>{stores.length ? 'Try another name or type.' : 'Check back soon.'}</Empty>}
      <div className="sf-dir">
        {shown.map((s) => (
          <Link key={s.slug} to={`/store/${s.slug}`} className="sf-dir-card">
            <span className="sf-dir-banner" style={s.banner ? { backgroundImage: `url("${s.banner}")` } : undefined} />
            <Logo store={s} />
            <h2>{s.name}</h2>
            <p className="sf-muted">{STORE_TYPES[s.type]} · {s.district}, {s.state}</p>
            <p className="sf-dir-badges"><Verified store={s} /></p>
            <p className="sf-muted">{s.reviews ? <><Stars v={s.rating} n={s.reviews} /></> : 'No reviews yet'}</p>
            <span className="sf-go">{s.products} product{s.products === 1 ? '' : 's'}{s.rentals ? ` · ${s.rentals} for rent` : ''} <Icon name="arrow" size={15} /></span>
          </Link>
        ))}
      </div>
    </div>
  )
}

// ---------- product card ----------
function Card({ p, best, onEnquire, nursery }) {
  const { addToCart, wish, toggleWish, user, toast } = useApp()
  const nav = useNavigate()
  const [vid, setVid] = useState(() => minVariant(p).id)
  const v = p.variants.find((x) => x.id === vid) || p.variants[0]
  const inWish = wish.includes(p.id)
  const save = () => { if (!user) { toast('Log in to save products'); nav('/login'); return } toggleWish(p.id) }
  return (
    <article className="sf-pcard">
      <div className="sf-pimg">
        <Link to={`/product/${p.slug}`} aria-label={p.name}><ProductArt p={p} fit="slice" /></Link>
        <div className="sf-flags">
          {best && <span className="sf-flag">Best seller</span>}
          {p.reviews >= 3 && p.rating >= 4.5 && <span className="sf-flag alt">Top rated</span>}
          {isOrganic(p) && <span className="sf-flag leaf">Organic</span>}
        </div>
        <button className="sf-wish" onClick={save} aria-pressed={inWish} aria-label={inWish ? `Remove ${p.name} from wishlist` : `Add ${p.name} to wishlist`}><Icon name="heart" size={17} fill={inWish} /></button>
      </div>
      <div className="sf-pbody">
        <span className="sf-brand">{p.brand}</span>
        <h3><Link to={`/product/${p.slug}`}>{p.name}</Link></h3>
        {p.plantType && <p className="sf-muted">{p.plantType[0].toUpperCase() + p.plantType.slice(1)} plant{p.plantAge ? ` · age ${p.plantAge}` : ''}</p>}
        <p className="sf-muted">{p.reviews ? <Stars v={p.rating} n={p.reviews} /> : 'No reviews yet'}</p>
        <p className="sf-price"><b>{inr(v.price)}</b>{v.mrp > v.price && <><s>{inr(v.mrp)}</s><em>{disc(v)}% off</em></>}</p>
        {p.variants.length > 1
          ? <select value={v.id} onChange={(e) => setVid(Number(e.target.value))} aria-label={`Pack size of ${p.name}`}>{p.variants.map((x) => <option key={x.id} value={x.id}>{x.pack}</option>)}</select>
          : <p className="sf-pack">{v.pack}</p>}
        <p className={`sf-stock ${v.stock === 0 ? 'out' : v.stock < 10 ? 'low' : ''}`}>{v.stock === 0 ? 'Out of stock' : v.stock < 10 ? `Only ${v.stock} left` : 'In stock'}</p>
        <button className="sf-btn block" disabled={!v.stock} onClick={() => addToCart(p, v)}><Icon name="cart" size={16} /> Add to cart</button>
        {nursery && p.category === 'nursery-plants' && <button className="sf-btn line block" onClick={() => onEnquire(p.slug)}>Request bulk saplings</button>}
      </div>
    </article>
  )
}

function RentalCard({ r, onBook }) {
  return (
    <article className="sf-pcard">
      <div className="sf-pimg"><Link to={`/rentals/${r.id}`} aria-label={r.name}>{r.images?.[0] ? <img src={r.images[0]} alt={r.name} loading="lazy" /> : <span className="sf-noimg"><Icon name={r.icon} size={52} /></span>}</Link><div className="sf-flags"><span className="sf-flag alt">For rent</span></div></div>
      <div className="sf-pbody">
        <span className="sf-brand">{r.units} unit{r.units > 1 ? 's' : ''}</span>
        <h3><Link to={`/rentals/${r.id}`}>{r.name}</Link></h3>
        <p className="sf-muted">{r.desc}</p>
        <p className="sf-price"><b>{inr(r.rate)}</b><span>per day</span></p>
        <p className="sf-muted">Refundable deposit {inr(r.deposit)}</p>
        <button className="sf-btn block" onClick={() => onBook(r)}><Icon name="clock" size={16} /> Check dates and book</button>
      </div>
    </article>
  )
}

// ---------- one store ----------
function useStoreSeo(data) {
  useEffect(() => {
    if (!data) return undefined
    const { store } = data
    document.title = `${store.name} – ${STORE_TYPES[store.type]} in ${store.district} | KrishMitra`
    const meta = document.querySelector('meta[name="description"]')
    const before = meta?.content
    if (meta) meta.content = (store.tagline || store.about || `${store.name}, ${store.district}, ${store.state}`).slice(0, 160)
    return () => { if (meta) meta.content = before }
  }, [data])
}

export function Storefront() {
  const { slug } = useParams()
  const { user, toast } = useApp()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [sort, setSort] = useState('popular')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // { kind: 'enquiry' | 'complaint' | 'rent', ... }
  useEffect(() => { setTab('all'); setQ(''); setMin(''); setMax(''); setPage(1); setModal(null) }, [slug])
  useEffect(() => { setPage(1) }, [tab, q, min, max, sort])
  const key = ['store', slug, user?.id]
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => call(`/stores/${slug}`), retry: false })
  useStoreSeo(data)

  const needLogin = (what) => {
    if (user) return false
    toast(`Log in to ${what}`)
    nav(`/login?next=${encodeURIComponent(`/store/${slug}`)}`)
    return true
  }
  const follow = useMutation({
    mutationFn: (on) => call(`/stores/${slug}/follow`, undefined, on ? 'PUT' : 'DELETE'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['store', slug] }),
    onError: (e) => toast(e.message),
  })

  const bestSellers = useMemo(() => new Set([...(data?.products || [])].filter((p) => p.sold >= 5).sort((a, b) => b.sold - a.sold).slice(0, 3).map((p) => p.slug)), [data])

  if (isLoading) return <div className="sf container"><div className="skeleton" style={{ minHeight: 240 }} /><Skeletons n={4} /></div>
  if (error) return <div className="container"><Empty icon="search" title={error.message === 'Store not found' ? 'Store not found' : 'Could not load this store'}><Link to="/stores">See all stores</Link></Empty></div>

  const { store, products, rentals, stats, following } = data
  const nursery = store.type === 'nursery'
  const equipment = store.type === 'equipment'
  const tabs = [
    ['all', 'All Products', products.length + rentals.length],
    ...(equipment ? [['rent', 'Rentals', rentals.length]] : []),
    ...TABS[store.type].map(([k, label, test]) => [k, label, products.filter(test).length]),
  ]
  const test = TABS[store.type].find(([k]) => k === tab)?.[2] || (() => true)
  const match = (...parts) => parts.join(' ').toLowerCase().includes(q.trim().toLowerCase())
  const priced = (n) => (!min || n >= Number(min)) && (!max || n <= Number(max))
  const shownRentals = tab === 'all' || tab === 'rent' ? rentals.filter((r) => match(r.name, r.desc) && priced(r.rate)) : []
  const by = { popular: (a, b) => b.sold - a.sold, price_asc: (a, b) => minVariant(a).price - minVariant(b).price, price_desc: (a, b) => minVariant(b).price - minVariant(a).price, rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews }[sort]
  const shown = tab === 'rent' ? [] : products.filter((p) => test(p) && match(p.name, p.brand, p.activeIngredient || '') && priced(minVariant(p).price)).sort(by)
  const items = [...shownRentals.map((r) => ({ rental: r })), ...shown.map((p) => ({ p }))]
  const pages = Math.max(1, Math.ceil(items.length / PER_PAGE))
  const pageItems = items.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const filtered = q || min || max || tab !== 'all'
  const clear = () => { setQ(''); setMin(''); setMax(''); setTab('all') }

  const enquire = (initial) => { if (!needLogin('request a quotation')) setModal({ kind: 'enquiry', initial }) }
  const book = (item) => { if (!needLogin('book equipment')) setModal({ kind: 'rent', item }) }
  const wa = `https://wa.me/91${store.phone}?text=${encodeURIComponent(`Hi ${store.name}, I saw your store on KrishMitra.`)}`
  const enquiryLabel = nursery ? 'Bulk sapling order' : 'Bulk order enquiry'
  const ld = { '@context': 'https://schema.org', '@type': 'Store', name: store.name, description: store.about || store.tagline, telephone: `+91${store.phone}`, address: { '@type': 'PostalAddress', addressLocality: store.district, addressRegion: store.state, addressCountry: 'IN' }, ...(stats.reviews > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: stats.rating, reviewCount: stats.reviews } }) }
  const info = [
    ['shield', 'Seller verification', store.verified ? 'Documents checked and verified by the marketplace.' : 'Not yet verified by the marketplace.', [store.licence && `Dealer licence ${store.licence}`, store.accreditation && `${store.accreditation.authority} accreditation ${store.accreditation.ref}`].filter(Boolean).join(' · ')],
    ['headset', 'Customer support', store.support_hours || 'Support hours not provided by the supplier.', `+91 ${store.phone}`],
    ['receipt', 'Returns and replacement', store.return_policy || 'The supplier has not published a policy yet. Ask before you order.'],
    ['truck', 'Delivery', store.delivery_info || 'Delivery details not provided by the supplier.', store.delivery_days && `Usually delivered in about ${store.delivery_days} day${store.delivery_days > 1 ? 's' : ''}`],
  ]

  return (
    <div className="sf container">
      <script type="application/ld+json">{JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/stores">Supplier stores</Link><Icon name="arrow" size={12} /><span>{store.name}</span></nav>

      <header className="sf-banner" style={store.banner ? { '--banner': `url("${store.banner}")` } : undefined}>
        <Logo store={store} className="big" />
        <div className="sf-banner-main">
          <p className="sf-banner-badges"><span className="sf-badge">{STORE_TYPES[store.type]}</span><Verified store={store} /></p>
          <h1>{store.name}</h1>
          {store.tagline && <p className="sf-tagline">{store.tagline}</p>}
          <p className="sf-meta">
            <span>{stats.reviews ? <><Icon name="star" size={14} fill /> <b>{stats.rating}</b> ({stats.reviews} review{stats.reviews > 1 ? 's' : ''})</> : 'No reviews yet'}</span>
            <span><Icon name="pin" size={14} /> {store.district}, {store.state}</span>
            {store.delivery_days && <span><Icon name="truck" size={14} /> About {store.delivery_days} day{store.delivery_days > 1 ? 's' : ''}</span>}
            <span><Icon name="user" size={14} /> {stats.followers} follower{stats.followers === 1 ? '' : 's'}</span>
          </p>
        </div>
        <div className="sf-banner-act">
          <button className="sf-btn light" aria-pressed={following} disabled={follow.isPending} onClick={() => { if (!needLogin('follow stores')) follow.mutate(!following) }}><Icon name={following ? 'check' : 'plus'} size={16} /> {following ? 'Following' : 'Follow Store'}</button>
          <a className="sf-btn ghost" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={17} /> WhatsApp</a>
          <a className="sf-btn ghost" href={`tel:+91${store.phone}`}><Icon name="phone" size={16} /> Call</a>
        </div>
      </header>

      <section className="sf-info" aria-label="Store information">
        {info.map(([icon, title, text, extra]) => <div key={title}><span><Icon name={icon} size={19} /></span><div><b>{title}</b><p>{text}</p>{extra && <p className="sf-strong">{extra}</p>}</div></div>)}
      </section>

      <div className="sf-nav">
        <div className="sf-tabs" role="tablist" aria-label="Store categories">{tabs.map(([k, label, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}<small>{n}</small></button>)}</div>
        <label className="sf-search"><Icon name="search" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search in ${store.name}…`} aria-label={`Search in ${store.name}`} /></label>
      </div>

      <div className="sf-layout">
        <aside className="sf-side">
          <div className="sf-card sf-cats">
            <h2>Shop by category</h2>
            {tabs.map(([k, label, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><span>{label}</span><small>{n}</small></button>)}
          </div>
          <div className="sf-card sf-price-filter">
            <h2>{tab === 'rent' ? 'Rent per day' : 'Price'}</h2>
            <div><input type="number" min="0" placeholder="Min ₹" aria-label="Minimum price" value={min} onChange={(e) => setMin(e.target.value)} /><input type="number" min="0" placeholder="Max ₹" aria-label="Maximum price" value={max} onChange={(e) => setMax(e.target.value)} /></div>
          </div>
          {products.length > 0 && (
            <div className="sf-card sf-bulk">
              <h2>{enquiryLabel}</h2>
              <p>{nursery ? 'Planting an orchard or field? Ask for a rate on large numbers of saplings.' : 'Buying in quantity? Ask this supplier for a quotation.'}</p>
              <button className="sf-btn light block" onClick={() => enquire()}>Request quotation</button>
              {nursery && <Link className="sf-bulk-link" to="/schemes">Planting under a government scheme? See what is available</Link>}
            </div>
          )}
          <div className="sf-card">
            <h2>About our store</h2>
            <p className="sf-muted">{store.about || 'The supplier has not added a description yet.'}</p>
          </div>
          <div className="sf-card">
            <h2>Store statistics</h2>
            <dl className="sf-stats">
              <div><dt>Products</dt><dd>{products.length}</dd></div>
              {equipment && <div><dt>For rent</dt><dd>{rentals.length}</dd></div>}
              <div><dt>Orders delivered</dt><dd>{stats.orders_delivered}</dd></div>
              <div><dt>Followers</dt><dd>{stats.followers}</dd></div>
              <div><dt>On KrishMitra since</dt><dd>{new Date(store.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</dd></div>
            </dl>
          </div>
          <div className="sf-card sf-contact">
            <h2>Contact supplier</h2>
            <a href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} /> WhatsApp</a>
            <a href={`tel:+91${store.phone}`}><Icon name="phone" size={16} /> +91 {store.phone}</a>
          </div>
        </aside>

        <div className="sf-main">
          <div className="sf-bar">
            <p role="status">{items.length} result{items.length === 1 ? '' : 's'}{filtered && <button onClick={clear}>Clear filters</button>}</p>
            <label>Sort by <select value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <div className="sf-grid">
            {pageItems.map((x) => (x.rental
              ? <RentalCard key={`r-${x.rental.id}`} r={x.rental} onBook={book} />
              : <Card key={x.p.id} p={x.p} best={bestSellers.has(x.p.slug)} nursery={nursery} onEnquire={enquire} />))}
          </div>
          {!items.length && <Empty icon="box" title={products.length || rentals.length ? 'Nothing matches' : 'Nothing listed yet'}>{products.length || rentals.length ? 'Try another word, category or price.' : 'This supplier has not listed anything yet.'}</Empty>}
          {pages > 1 && (
            <nav className="sf-pages" aria-label="Pages">
              {Array.from({ length: pages }, (_, i) => <button key={i} aria-current={page === i + 1 ? 'page' : undefined} className={page === i + 1 ? 'on' : ''} onClick={() => { setPage(i + 1); document.querySelector('.sf-nav')?.scrollIntoView({ behavior: 'smooth' }) }}>{i + 1}</button>)}
            </nav>
          )}
          <StoreReviews slug={slug} />
        </div>
      </div>

      <footer className="sf-foot">
        <div><h3>About KrishMitra</h3><p>A marketplace that connects farmers with local agricultural suppliers.</p></div>
        <div><h3>Supplier</h3><p>{store.name}<br />{store.district}, {store.state}{store.licence && <><br />Licence {store.licence}</>}</p></div>
        <div><h3>Contact</h3><p><a href={`tel:+91${store.phone}`}>+91 {store.phone}</a><br /><a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>{store.support_hours && <><br />{store.support_hours}</>}</p></div>
        <div><h3>Policies and help</h3><p>{store.return_policy ? 'Returns and delivery terms are shown above.' : 'Confirm return terms with the supplier.'}<br /><button onClick={() => { if (!needLogin('report a problem')) setModal({ kind: 'complaint' }) }}>Report a problem</button><br /><Link to="/requests">My requests</Link></p></div>
      </footer>

      {modal?.kind === 'enquiry' && <BulkEnquiryModal store={store} products={products} initial={modal.initial} onClose={() => setModal(null)} />}
      {modal?.kind === 'rent' && <RentalModal item={modal.item} onClose={() => setModal(null)} />}
      {modal?.kind === 'complaint' && <ComplaintModal store={store} onClose={() => setModal(null)} />}
    </div>
  )
}
