import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, call, disc, inr } from '../lib/api'
import { crops as allCrops, pests as allPests } from '../data/mock'
import { Empty, Stars } from '../components/ui'
import Icon, { ProductArt } from '../components/Icon'
import { SUPPORT_PHONE, SUPPORT_TEL, WHATSAPP_NUMBER } from '../components/WhatsAppButton'
import { ReviewCard } from '../components/StoreExtras'
import './store.css'
import './product.css'
import { useApp } from '../lib/store'

const REVIEWS = [['Ramesh Kumar', 5, '2 weeks ago', 'Worked as described, the pack was sealed and intact. Results were visible within a week.', 48], ['Sunita K.', 4, '1 month ago', 'Good product. Delivery took 4 days but support kept me updated.', 21]]
const HIGHLIGHTS = {
  seeds: [['bolt', 'High\nYield'], ['shield', 'Disease\nResistant'], ['leaf', 'Suitable for\nAll Soils']],
  fert: [['bolt', 'Balanced\nNutrition'], ['sprout', 'Better Crop\nGrowth'], ['leaf', 'Suitable for\nMany Crops']],
  prot: [['shield', 'Effective\nControl'], ['leaf', 'Crop Safe\nas per Label'], ['bug', 'Targets Key\nPests']],
}
const kindOf = (c) => (c === 'seeds' ? 'seeds' : c === 'nursery-plants' ? 'plant' : ['fertilizers', 'micronutrients', 'growth-promoters'].includes(c) ? 'fert' : 'prot')
const BANNER = { seeds: ['Better Seeds.', 'Higher Harvest.'], fert: ['Right Nutrition.', 'Richer Harvest.'], prot: ['Protect Early.', 'Harvest More.'], plant: ['Plant Well.', 'Grow Strong.'] }
// Demo rating spread built from the product's average (there is no per-star data yet).
function spread(r) {
  const w = [1, 2, 3, 4, 5].map((s) => Math.exp(-((s - r) ** 2) / 0.8))
  const t = w.reduce((x, y) => x + y, 0)
  const pc = w.map((x) => Math.round((x / t) * 100))
  pc[Math.round(r) - 1] += 100 - pc.reduce((x, y) => x + y, 0)
  return pc.reverse()
}
function Robot() {
  return (
    <svg viewBox="0 0 120 130" className="pdp-art" aria-hidden="true">
      <path d="M60 14v14" stroke="#1f7a3f" strokeWidth="4" strokeLinecap="round" /><path d="M60 16c-4-10 6-14 12-10-1 8-6 11-12 10z" fill="#3fb34f" />
      <rect x="20" y="28" width="80" height="58" rx="26" fill="#e9f7ee" stroke="#b7e3c4" strokeWidth="3" />
      <rect x="30" y="40" width="60" height="34" rx="17" fill="#0e2a1f" />
      <circle cx="46" cy="57" r="7" fill="#46e08a" /><circle cx="74" cy="57" r="7" fill="#46e08a" />
      <path d="M52 68q8 5 16 0" stroke="#46e08a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="34" y="92" width="52" height="30" rx="14" fill="#d8f0e0" stroke="#b7e3c4" strokeWidth="3" />
      <circle cx="60" cy="107" r="6" fill="#3fb34f" />
    </svg>
  )
}
function Expert() {
  return (
    <svg viewBox="0 0 120 130" className="pdp-art" aria-hidden="true">
      <circle cx="60" cy="48" r="26" fill="#f1c9a5" /><path d="M32 48c0-22 16-30 30-28 14 2 26 12 24 30-6-12-14-16-26-16-12 0-20 6-28 14z" fill="#2b1b12" />
      <circle cx="50" cy="50" r="2.6" fill="#2b1b12" /><circle cx="70" cy="50" r="2.6" fill="#2b1b12" /><path d="M52 62q8 6 16 0" stroke="#a5553b" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M18 128c0-26 16-40 42-40s42 14 42 40z" fill="#fff" stroke="#d7e4dc" strokeWidth="3" />
      <path d="M46 90l14 20 14-20" fill="#cfe9d8" /><circle cx="38" cy="106" r="5" fill="none" stroke="#1f7a3f" strokeWidth="3" /><path d="M43 104q14-8 16 4" stroke="#1f7a3f" strokeWidth="3" fill="none" />
    </svg>
  )
}

function Related({ items }) {
  const row = useRef(null)
  const { addToCart } = useApp()
  if (!items.length) return null
  const mv = (d) => row.current?.scrollBy({ left: d * 230, behavior: 'smooth' })
  return (
    <section className="pdp-card pdp-rel" id="pdp-similar">
      <header><h3>Related Products</h3><Link to="/products">View All <Icon name="arrow" size={14} /></Link></header>
      <div className="pdp-rel-wrap">
        <button className="pdp-rel-arrow l" onClick={() => mv(-1)} aria-label="Scroll left"><Icon name="arrow" size={16} style={{ transform: 'scaleX(-1)' }} /></button>
        <div className="pdp-rel-row" ref={row}>
          {items.map((r) => { const rv = r.variants[0]; return (
            <article key={r.id} className="pdp-rel-card">
              <Link to={`/product/${r.slug}`} className="pdp-rel-img" aria-label={r.name}><ProductArt p={r} /></Link>
              <h4><Link to={`/product/${r.slug}`}>{r.name}</Link></h4>
              <small>{r.brand}</small>
              <div className="pdp-rel-pr"><b>{inr(rv.price)}</b>{rv.mrp > rv.price && <><s>{inr(rv.mrp)}</s><em>{disc(rv)}% OFF</em></>}</div>
              <div className="pdp-rel-ft"><span><Icon name="star" size={12} fill /> {r.rating} <i>({r.reviews})</i></span><button disabled={!rv.stock} onClick={() => addToCart(r, rv)}>Add</button></div>
            </article>
          ) })}
        </div>
        <button className="pdp-rel-arrow r" onClick={() => mv(1)} aria-label="Scroll right"><Icon name="arrow" size={16} /></button>
      </div>
    </section>
  )
}


// Image gallery with prev/next arrows, thumbnails, dots, swipe and keyboard support.
// Uses p.images (array of URLs) when a product has several photos; otherwise the main pack image
// is followed by generated info slides so there is always more to see.
function Gallery({ p, v, cropNames, targets }) {
  const [i, setI] = useState(0)
  const touch = useRef(null)
  const slides = p.images?.length
    ? p.images.map((src, n) => ({ key: `img${n}`, label: `Photo ${n + 1}`, node: <img className="art photo" src={src} alt={`${p.name} – photo ${n + 1}`} /> }))
    : [
        { key: 'main', label: 'Pack', node: <ProductArt p={p} /> },
        { key: 'details', label: 'Details', icon: 'info', node: (
          <div className="gal-info"><h4>Product details</h4>
            {[['Brand', p.brand], ['Type', p.productType], ['Formulation', p.formulation], ['Active ingredient', p.activeIngredient], ['Pack size', v.pack]].filter(([, x]) => x).map(([k, x]) => <div key={k}><small>{k}</small><b>{x}</b></div>)}
          </div>) },
        { key: 'crops', label: 'Crops', icon: 'leaf', node: (
          <div className="gal-info"><h4>Suitable crops</h4>
            <div className="chips">{(cropNames.length ? cropNames : ['See label']).map((c) => <span key={c} className="badge">{c}</span>)}</div>
            {targets.length > 0 && <><h4 style={{ marginTop: 22 }}>Controls</h4><div className="chips">{targets.map((t) => <span key={t} className="badge warn">{t}</span>)}</div></>}
          </div>) },
        { key: 'usage', label: 'Usage', icon: 'flask', node: (
          <div className="gal-info"><h4>How to use</h4><p>{p.application}</p><h4 style={{ marginTop: 18 }}>Dosage</h4><p>{p.dosage}</p>
            <div className="notice info" style={{ marginTop: 14 }}><Icon name="info" size={18} />Always follow the label on the pack.</div>
          </div>) },
      ]
  const n = slides.length
  const go = (d) => setI((x) => (x + d + n) % n)
  useEffect(() => { setI(0) }, [p.slug])
  const onKey = (e) => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1) }
  const onTouchEnd = (e) => {
    if (touch.current == null) return
    const dx = e.changedTouches[0].clientX - touch.current
    touch.current = null
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
  }
  return (
    <div className="gal" role="group" aria-roledescription="carousel" aria-label={`${p.name} images`} tabIndex={0} onKeyDown={onKey}>
      <div className="gal-main" onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={onTouchEnd}>
        <div className="gal-track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((s, k) => <div key={s.key} className="gal-slide" aria-hidden={k !== i} role="group" aria-label={`${k + 1} of ${n}`}>{s.node}</div>)}
        </div>
        {n > 1 && <>
          <button className="gal-arrow prev" onClick={() => go(-1)} aria-label="Previous image"><Icon name="arrow" size={20} style={{ transform: 'scaleX(-1)' }} /></button>
          <button className="gal-arrow next" onClick={() => go(1)} aria-label="Next image"><Icon name="arrow" size={20} /></button>
          <span className="gal-count" aria-live="polite">{i + 1} / {n}</span>
        </>}
      </div>
      {n > 1 && <div className="gal-thumbs">
        {slides.map((s, k) => (
          <button key={s.key} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={`Show ${s.label}`} aria-current={k === i}>
            {s.key === 'main' || s.key.startsWith('img') ? s.node : <span className="gal-ico"><Icon name={s.icon} size={22} /><small>{s.label}</small></span>}
          </button>
        ))}
      </div>}
    </div>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const { addToCart, startBuyNow, pincode, setPincode, wish, toggleWish, user, toast } = useApp()
  const nav = useNavigate()
  const { data: p, isLoading } = useQuery({ queryKey: ['product', slug], queryFn: () => api.product(slug) })
  const { data: related = [] } = useQuery({ queryKey: ['related', p?.id], queryFn: () => api.related(p), enabled: !!p })
  const [vi, setVi] = useState(0)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState(0)
  const [full, setFull] = useState(false)
  const [pin, setPin] = useState(pincode)
  const [del, setDel] = useState(null)
  // A supplier's product shows only what the backend knows about that supplier and its buyers.
  const { data: shop } = useQuery({ queryKey: ['store', p?.store, user?.id], queryFn: () => call(`/stores/${p.store}`), enabled: !!p?.store, retry: false })
  const { data: real } = useQuery({ queryKey: ['store-reviews', p?.store, p?.slug], queryFn: () => call(`/stores/${p.store}/reviews?product=${encodeURIComponent(p.slug)}`), enabled: !!p?.store, retry: false })
  useEffect(() => { setVi(0); setQty(1); setTab(0); setFull(false) }, [slug])
  useEffect(() => { if (p) document.title = `${p.name} – Lakshmi Agency` }, [p])

  if (isLoading) return <div className="container pad"><div className="skeleton" style={{ minHeight: 420 }} /></div>
  if (!p) return <div className="container"><Empty icon="search" title="Product not found"><Link to="/products">Browse products</Link></Empty></div>

  const v = p.variants[vi]
  const own = !p.store // sold by KrishMitra's own demo catalogue
  const seller = shop?.store
  const kind = kindOf(p.category)
  const cropNames = allCrops.filter((c) => p.crops.includes(c.slug)).map((c) => c.name)
  const targets = allPests.filter((x) => p.pests.includes(x.id)).map((x) => x.name)
  const cropImg = p.crops.find((c) => allCrops.some((x) => x.slug === c)) || 'other'
  const inWish = wish.includes(p.id)
  const buyNow = () => {
    if (!user) { toast('Log in to buy this product'); nav(`/login?next=${encodeURIComponent(`/product/${p.slug}`)}`); return }
    startBuyNow(p, v, qty)
    nav('/checkout?buy=1')
  }
  const save = () => { if (!user) { toast('Log in to save products'); nav('/login'); return } toggleWish(p.id) }
  const check = async () => { const r = await api.pincode(pin); setDel(r); if (r.ok) setPincode(pin) }
  const goTab = (i, id) => { setTab(i); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, brand: { '@type': 'Brand', name: p.brand }, ...(p.reviews > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviews } }), offers: { '@type': 'Offer', priceCurrency: 'INR', price: v.price, availability: v.stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } }
  const sub = [p.productType, p.formulation, p.activeIngredient].filter(Boolean).join(' • ')
  const dist = own ? spread(p.rating) : (real?.breakdown || []).map((n) => (real.count ? Math.round((n / real.count) * 100) : 0))
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hi, I have a question about ${p.name}.`)}`
  const SPECS = [
    [['Product Category', p.category.replace(/-/g, ' ')], ['Brand', p.brand], ['Type', p.productType], ['Formulation', p.formulation], ['Pack Size', v.pack]],
    [...(kind === 'plant' ? [['Plant type', p.plantType], ['Plant age', p.plantAge]] : [['Active Ingredient', p.activeIngredient]]), ['Manufacturer', p.manufacturer], ['SKU', v.sku], ['Licence / Reg.', p.licence || 'Not applicable'], ['Availability', v.stock > 10 ? 'In stock' : v.stock > 0 ? `Only ${v.stock} left` : 'Out of stock']],
  ]
  const usage = [
    [['Dosage', p.dosage], ['Application', p.application], ['Storage', p.storage]],
    [['Precautions', p.precautions], ...(kind === 'plant' ? [] : [['Safety', 'Keep away from children and food'], ['Label', 'Follow label instructions']])],
  ]

  return (
    <div className="container pdp">
      <script type="application/ld+json">{JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
      <div className="crumbs"><Link to="/shop"><Icon name="home" size={14} /></Link><Icon name="arrow" size={12} /><Link to={`/products?category=${p.category}`}>{p.category.replace(/-/g, ' ')}</Link><Icon name="arrow" size={12} /><span>{p.name}</span></div>

      <div className="pdp-top">
        <div className="pdp-gal">
          <Gallery p={p} v={v} cropNames={cropNames} targets={targets} />
          {own && <span className="pdp-verified"><Icon name="check" size={13} /> Verified Product</span>}
          <button className="pdp-wish" onClick={save} aria-pressed={inWish} aria-label={inWish ? 'Remove from wishlist' : 'Save to wishlist'}><Icon name="heart" size={18} fill={inWish} /></button>
        </div>

        <div className="pdp-info">
          <h1>{p.name}</h1>
          <p className="pdp-sub">{sub}</p>
          <div className="pdp-rate">{p.reviews > 0 ? <><Icon name="star" size={16} fill /><b>{p.rating}</b><span>({p.reviews} reviews)</span></> : <span>No reviews yet</span>}{(own || seller?.verified) && <><i /><span className="pdp-trust"><Icon name="shield" size={15} /> {own ? 'Trusted Seller' : 'Verified seller'}</span></>}</div>
          <div className="pdp-price"><strong>{inr(v.price)}</strong>{v.mrp > v.price && <><s>{inr(v.mrp)}</s><em>{disc(v)}% OFF</em></>}</div>
          <p className="pdp-pack">Inclusive of all taxes <span>•</span> Pack Size: {v.pack}</p>
          {p.variants.length > 1 && <div className="pdp-chips" role="radiogroup" aria-label="Pack size">{p.variants.map((x, i) => <button key={x.id} role="radio" aria-checked={i === vi} className={i === vi ? 'on' : ''} onClick={() => { setVi(i); setQty(1) }}>{x.pack} · {inr(x.price)}</button>)}</div>}

          {own && HIGHLIGHTS[kind] && <div className="pdp-feat">{HIGHLIGHTS[kind].map(([ic, t]) => <div key={t}><Icon name={ic} size={26} /><span>{t.split('\n').map((l, n) => <span key={n}>{l}</span>)}</span></div>)}</div>}

          <div className="pdp-qty">
            <b>Quantity:</b>
            <div className="pdp-stepper"><button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease" disabled={qty <= 1}><Icon name="minus" size={16} /></button><span>{qty}</span><button onClick={() => setQty(Math.min(v.stock || 1, qty + 1))} aria-label="Increase"><Icon name="plus" size={16} /></button></div>
            <small>({v.pack} per pack)</small>
          </div>
          <div className="pdp-cta">
            <button className="add" disabled={!v.stock} onClick={() => addToCart(p, v, qty)}><Icon name="cart" size={19} /> {v.stock ? 'Add to Cart' : 'Out of stock'}</button>
            <button className="buy" disabled={!v.stock} onClick={buyNow}><Icon name="bolt" size={19} /> Buy Now</button>
          </div>

          {!own && <div className="pdp-del">
            <b><Icon name="truck" size={18} /> Delivery by {p.storeName}</b>
            <p>{seller?.delivery_info || 'The supplier has not published delivery details. Ask before you order.'}{seller?.delivery_days ? ` Usually about ${seller.delivery_days} day${seller.delivery_days > 1 ? 's' : ''}.` : ''}</p>
          </div>}
          {own && <div className="pdp-del">
            <b><Icon name="pin" size={18} /> Check Delivery Availability</b>
            <div className="pdp-pin"><input inputMode="numeric" maxLength={6} placeholder="Enter PIN Code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} aria-label="Pincode" onKeyDown={(e) => e.key === 'Enter' && check()} /><button onClick={check}>Check</button></div>
            <p role="status"><Icon name={del && !del.ok ? 'warn' : 'truck'} size={17} />{del ? (del.ok ? `Deliverable · estimated by ${del.date} (${del.days} days)` : del.msg) : 'Delivery: 2–3 Business Days'}</p>
          </div>}
          {p.regulated && <div className="notice" style={{ marginTop: 14 }}><Icon name="shield" size={20} /><div><b>Regulated product.</b> Sale is subject to eligibility, licence and location checks, plus label confirmations at checkout. {p.licence && <>Reg.: {p.licence}.</>}</div></div>}
        </div>

        <aside className="pdp-side">
          <div className="pdp-seller">
            <div className="pdp-logo">{own || seller?.logo ? <img src={seller?.logo || '/img/krishmitra-mark.png'} alt="" /> : <b aria-hidden="true">{p.storeName.split(/\s+/).slice(0, 2).map((w) => w[0]).join('')}</b>}</div>
            {own ? (
              <div><h3>{p.brand} <span className="ok"><Icon name="check" size={11} /></span></h3><p>{p.reviews > 0 ? <><b>{p.rating}</b> <Icon name="star" size={13} fill /> <span>({p.sold || 0}+ sold)</span></> : <span>New listing</span>}</p><p className="cert"><Icon name="shield" size={14} /> {p.licence ? 'Licensed Seller' : 'Verified Seller'}</p></div>
            ) : (
              <div>
                <h3>{p.storeName} {seller?.verified && <span className="ok"><Icon name="check" size={11} /></span>}</h3>
                <p>{shop?.stats.reviews ? <><b>{shop.stats.rating}</b> <Icon name="star" size={13} fill /> <span>({shop.stats.reviews} review{shop.stats.reviews > 1 ? 's' : ''})</span></> : <span>No reviews yet</span>}</p>
                <p className="cert"><Icon name="shield" size={14} /> {seller?.verified ? 'Verified seller' : 'Not yet verified'}{seller?.demo ? ' · Demo store' : ''}</p>
              </div>
            )}
            <Link to={p.store ? `/store/${p.store}` : `/products?brand=${encodeURIComponent(p.brand)}`} className="pdp-store">Visit Store <Icon name="arrow" size={14} /></Link>
          </div>
          <ul className="pdp-trustl">
            {own ? (<>
              <li><Icon name="shield" size={20} /> 100% Genuine Products</li>
              <li><Icon name="receipt" size={20} /> Easy 7 Days Return</li>
              <li><Icon name="headset" size={20} /> 24/7 Farmer Support</li>
            </>) : (<>
              <li><Icon name="receipt" size={20} /> {seller?.return_policy || 'Returns: ask the supplier'}</li>
              <li><Icon name="headset" size={20} /> {seller?.support_hours || 'Support hours not given'}</li>
            </>)}
          </ul>
          <div className="pdp-promo" style={{ backgroundImage: `linear-gradient(90deg,rgba(255,255,255,0) 15%,rgba(11,59,36,.78)),url(/img/crops/${cropImg}.jpg)` }}>
            <p>{BANNER[kind][0]}<br />{BANNER[kind][1]}</p>
          </div>
        </aside>
      </div>

      <nav className="pdp-tabs" role="tablist" aria-label="Product sections">
        {[['Product Details', 'pdp-details'], ['Crop Suitability', 'pdp-crop'], ['Usage Instructions', 'pdp-usage'], [`Reviews (${p.reviews})`, 'pdp-reviews'], ['Similar Products', 'pdp-similar']].map(([t, id], i) => <button key={id} role="tab" aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => goTab(i, id)}>{t}</button>)}
      </nav>

      <div className="pdp-row2">
        <section className="pdp-card" id="pdp-details">
          <h3><span className="pdp-hic"><Icon name="shield" size={17} /></span> Product Specifications</h3>
          <div className="pdp-specs">{SPECS.map((col, n) => <dl key={n}>{col.map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val || '—'}</dd></div>)}</dl>)}</div>
          <p className="pdp-desc">{p.description}</p>
        </section>
        <section className="pdp-crop" id="pdp-crop">
          <div>
            <h3><Icon name="leaf" size={22} /> Crop Suitability</h3>
            <ul>
              <li><Icon name="check" size={16} /><span>Suitable Crops: <b>{cropNames.join(', ') || 'See label'}</b></span></li>
              <li><Icon name="check" size={16} /><span>Controls: <b>{targets.join(', ') || (kind === 'fert' ? 'Nutrient deficiency' : 'See label')}</b></span></li>
              <li><Icon name="check" size={16} /><span>Type: <b>{[p.productType, p.formulation].filter(Boolean).join(', ')}</b></span></li>
              {own && <li><Icon name="check" size={16} /><span>Best used: <b>Early morning or evening</b></span></li>}
              <li><Icon name="check" size={16} /><span>Pack: <b>{p.variants.map((x) => x.pack).join(' / ')}</b></span></li>
            </ul>
          </div>
          <div className="pdp-crop-img" style={{ backgroundImage: `url(/img/crops/${cropImg}.jpg)` }} />
        </section>
      </div>

      <div className="pdp-row3">
        <section className="pdp-card pdp-usage" id="pdp-usage">
          <h3><span className="pdp-hic flask"><Icon name="flask" size={17} /></span> Usage Instructions</h3>
          <div className="pdp-use">{usage.map((col, n) => <ul key={n}>{col.map(([k, val]) => <li key={k}><Icon name="check" size={14} /><span><b>{k}:</b> {val}</span></li>)}</ul>)}</div>
          <button className="pdp-guide" onClick={() => setFull((x) => !x)} aria-expanded={full}>{full ? 'Hide Guidelines' : 'View Full Guidelines'} <Icon name="arrow" size={14} /></button>
          {full && <div className="pdp-full">
            <div><h4>Dosage</h4><p>{p.dosage}</p></div>
            <div><h4>Application</h4><p>{p.application}</p></div>
            <div><h4>Precautions</h4><p>{p.precautions}</p></div>
            <div><h4>Storage</h4><p>{p.storage}</p></div>
            {p.faqs?.length > 0 && <div className="faq"><h4>FAQs</h4>{p.faqs.map(([q, an]) => <details key={q}><summary>{q}</summary><p>{an}</p></details>)}</div>}
            <p className="pdp-note"><Icon name="info" size={15} /> Always follow the label on the pack. Recommendations vary by crop, region and pest pressure. Consult your local agriculture officer.</p>
          </div>}
        </section>
        <div className="pdp-pair">
        <section className="pdp-ai">
          <div><h3><Icon name="sparkle" size={18} /> AI Product Suitability Checker</h3><p>Tell us your crop, location and soil type. Get AI recommendation for this product.</p><Link to="/ask-ai" className="pdp-pill">Check Suitability <Icon name="arrow" size={14} /></Link></div>
          <Robot />
        </section>
        <section className="pdp-ask">
          <div><h3><Icon name="phone" size={18} /> Ask an Agronomist</h3><p>Have a question?<br />Our experts are here to help.</p><a href={wa} target="_blank" rel="noopener noreferrer" className="pdp-pill">Chat Now <Icon name="arrow" size={14} /></a> <a href={SUPPORT_TEL} className="pdp-pill call" title={`Call +91 ${SUPPORT_PHONE}`}><Icon name="phone" size={14} /> Call Now</a></div>
          <Expert />
        </section>
        </div>
      </div>

      <div className="pdp-row4">
        <section className="pdp-card pdp-revs" id="pdp-reviews">
          <h3>Customer Reviews</h3>
          {p.reviews > 0 ? (
            <div className="pdp-sum">
              <div className="big"><b>{p.rating}</b><Stars v={p.rating} /><small>{p.reviews} Reviews</small></div>
              <ul>{dist.map((pc, n) => <li key={n}><span>{5 - n} <Icon name="star" size={11} fill /></span><i><u style={{ width: `${pc}%` }} /></i><em>{pc}%</em></li>)}</ul>
            </div>
          ) : <p className="muted">No reviews yet. Be the first after your order is delivered.</p>}
          {own
            ? <button className="pdp-write" onClick={() => toast('Reviews open after your order is delivered')}>Write a Review</button>
            : <Link className="pdp-write" to={`/store/${p.store}`}>{real?.can_review ? 'Write a review on the store page' : 'Buyers review on the store page'}</Link>}
        </section>
        <section className="pdp-card pdp-revlist">
          {p.reviews === 0 && <p className="muted">Reviews from buyers will appear here.</p>}
          {!own && real?.items.length > 0 && <div className="sf sf-reviews sf-flat">{real.items.slice(0, 4).map((r) => <ReviewCard key={r.id} r={r} />)}</div>}
          {own && p.reviews > 0 && <p className="muted">Sample reviews for this demo catalogue.</p>}
          {own && p.reviews > 0 && REVIEWS.map(([n, r, when, t, h]) => (
            <article key={n}>
              <header><span className="av">{n[0]}</span><div><b>{n}</b><div><Stars v={r} /><small>{when}</small></div></div></header>
              <p>{t}</p>
              <footer><span><Icon name="info" size={12} /> Sample</span><button onClick={() => toast('Thanks for your feedback')}>Helpful ({h})</button></footer>
            </article>
          ))}
        </section>
        <Related items={related} />
      </div>

      <div className="buybar">
        <div><b>{inr(v.price)}</b><small>{v.pack}</small></div>
        <button className="btn ghost" disabled={!v.stock} onClick={() => addToCart(p, v, qty)}><Icon name="cart" size={18} /> {v.stock ? 'Add' : 'Out of stock'}</button>
        {v.stock > 0 && <button className="btn lime" onClick={buyNow}>Buy now</button>}
      </div>
    </div>
  )
}
