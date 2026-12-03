import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, inr, minVariant } from '../lib/api'
import { crops, products } from '../data/mock'
import { languages } from '../lib/i18n'
import { useApp } from '../lib/store'
import { BUYER_KEYS, BUYER_TYPES } from '../lib/market'
import Icon, { Logo } from '../components/Icon'
import Stat from '../components/Stat'
import { Butterfly, Cloud, FarmHeroScene, FieldStrip, Plane, SoilBottom, SoilTop, Wave } from '../components/FarmScene'
import WhatsAppButton, { SUPPORT_PHONE, SUPPORT_TEL, WHATSAPP_MESSAGE, WHATSAPP_NUMBER } from '../components/WhatsAppButton'

const FEATURES = [
  ['shield', 'Genuine products', 'We buy only from licensed brands and suppliers, and every order comes with an invoice.'],
  ['truck', 'Delivery to your pincode', 'See the delivery date before you buy, then follow the parcel until it reaches your village.'],
  ['book', 'Safe-use guidance', 'Plain guides on reading labels, spraying safely and storing products, in your language.'],
]
const STEPS = [
  ['paddy', 'Pick your crop', 'Tell us what you grow. We show only the products that suit it.', 'Crop-wise product filters'],
  ['cart', 'Choose and pay', 'Compare pack sizes and prices. Pay by UPI, card, or on delivery where available.', 'UPI, card or cash on delivery'],
  ['truck', 'Get it at your village', 'Enter your pincode to see the delivery date and track the order to your door.', 'Delivery date before you pay'],
]
const SELL_STEPS = [['paddy', 'List your produce', 'Add the crop, quantity, grade and your asking price.'], ['bell', 'Receive offers', 'Verified buyers send offers straight to you.'], ['check', 'Agree and sell', 'Accept the best offer. Phone numbers are shared only then.']]
const FAQ = [
  ['Do I need an account to shop?', 'Yes. Create a free account or sign in with your mobile number to browse the store, fill your cart and track orders.'],
  ['Are the products genuine?', 'Yes. We buy from licensed brands and suppliers, and every order comes with an invoice.'],
  ['Can I buy pesticides online?', 'Yes, where the law allows. Some products need extra confirmations at checkout, and we check the licence and your delivery area before dispatch.'],
  ['Can I sell my harvest here?', 'Yes. Farm-to-Market lets you list produce and get offers from wholesale buyers, retailers, hotels and restaurants, food processors and exporters.'],
  ['How long does delivery take?', 'Usually 2 to 5 days, depending on your pincode. You can check the estimated date on any product page.'],
]

// One card per crop: season, cheapest product, and how much of the catalogue suits it.
const CROP_CARDS = crops.filter((c) => c.slug !== 'other').map((c) => {
  const ps = products.filter((p) => p.crops.includes(c.slug))
  return { ...c, count: ps.length, min: ps.length ? Math.min(...ps.map((p) => minVariant(p).price)) : null, pct: Math.round((ps.length / products.length) * 100) }
})
const HEADLINE = 'Everything your farm needs.'.split(' ')
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const d = (n) => ({ '--d': `${n}s` }) // reveal delay

// Sample offers shown in the Farm-to-Market board (illustration only).
const DEALS = {
  wholesale: { who: 'Sri Venkateswara Traders', crop: 'Tomato', grade: 'Grade A', qty: '20 quintal', ask: '₹1,400', offer: '₹1,480' },
  retailer: { who: 'Fresh Basket Stores', crop: 'Onion', grade: 'Grade A', qty: '10 quintal', ask: '₹1,250', offer: '₹1,320' },
  horeca: { who: 'Lakshmi Tiffin Centre', crop: 'Green chilli', grade: 'Grade B', qty: '3 quintal', ask: '₹4,000', offer: '₹4,200' },
  processor: { who: 'Godavari Food Products', crop: 'Tomato', grade: 'Processing', qty: '40 quintal', ask: '₹1,200', offer: '₹1,250' },
  exporter: { who: 'Southern Agro Exports', crop: 'Turmeric', grade: 'Export grade', qty: '15 quintal', ask: '₹9,500', offer: '₹9,800' },
}

function MarketBoard() {
  const [on, setOn] = useState(0)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const t = setInterval(() => setOn((v) => (v + 1) % BUYER_KEYS.length), 4600)
    return () => clearInterval(t)
  }, [hold])
  const k = BUYER_KEYS[on]
  const deal = DEALS[k]
  return (
    <div className="mb rv" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="mb-main">
        <div className="mb-tabs" role="tablist" aria-label="Who buys your produce">
          <span className="mb-cap">Who buys from you</span>
          {BUYER_KEYS.map((key, i) => (
            <button key={key} role="tab" aria-selected={on === i} className={`mb-tab ${on === i ? 'on' : ''}`} style={{ '--i': i }} onClick={() => setOn(i)}>
              <span className="mb-ic"><Icon name={BUYER_TYPES[key].icon} size={22} /></span>
              <span className="mb-tx"><b>{BUYER_TYPES[key].label}</b><small>{BUYER_TYPES[key].blurb}</small></span>
              <Icon name="arrow" size={16} />
              {on === i && !hold && <i className="mb-prog" key={`p${on}`} />}
            </button>
          ))}
        </div>
        <div className="mb-deal" key={k}>
          <span className="mb-live"><i /> Sample offer</span>
          <div className="mb-who">
            <span className="mb-ic lg"><Icon name={BUYER_TYPES[k].icon} size={26} /></span>
            <div><small>Offer from</small><b>{deal.who}</b><em>{BUYER_TYPES[k].short} · Verified buyer</em></div>
          </div>
          <div className="mb-crop"><b>{deal.crop}</b><span>{deal.grade}</span></div>
          <dl className="mb-nums">
            <div><dt>Quantity</dt><dd>{deal.qty}</dd></div>
            <div><dt>Your price</dt><dd>{deal.ask}<small>/quintal</small></dd></div>
            <div className="hi"><dt>Their offer</dt><dd>{deal.offer}<small>/quintal</small></dd></div>
          </dl>
          <div className="mb-act" aria-hidden="true"><span className="ok"><Icon name="check" size={16} /> Accept offer</span><span>Decline</span></div>
          <p className="mb-note">Phone numbers are shared only after you accept.</p>
        </div>
      </div>
      <ol className="mb-steps">
        {SELL_STEPS.map(([, t, dsc], n) => (
          <li key={t}><span className="mb-n">{n + 1}</span><div><b>{t}</b><small>{dsc}</small></div></li>
        ))}
      </ol>
      <div className="mb-foot">
        <Link to="/register" className="ls-primary">Start selling <Icon name="arrow" size={16} /></Link>
        <Link to="/login" className="ls-ghost">I'm a buyer</Link>
      </div>
    </div>
  )
}

export default function Landing() {
  const nav = useNavigate()
  const { lang, setLang } = useApp()
  const { data: quotes = [] } = useQuery({ queryKey: ['quotes'], queryFn: api.testimonials })
  const [solid, setSolid] = useState(false)
  const [contact, setContact] = useState('')
  const [cta2, setCta2] = useState('')
  const [auto, setAuto] = useState(true) // crop slider autoplay
  const track = useRef(null)
  const root = useRef(null)
  const paused = useRef(false)
  const inView = useRef(false)

  useEffect(() => { document.title = 'Lakshmi Agency – Everything your farm needs' }, [])

  // One animation loop: scroll progress, scroll + mouse parallax. Writes CSS variables only when something changed.
  useEffect(() => {
    const el = root.current
    if (!el) return undefined
    const calm = reducedMotion()
    const mouse = { x: 0, y: 0, cx: 0, cy: 0 }
    const hero = el.querySelector('.ls-hero')
    const onMove = (e) => { const r = hero.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width - 0.5) * 2; mouse.y = ((e.clientY - r.top) / r.height - 0.5) * 2 }
    const onLeave = () => { mouse.x = 0; mouse.y = 0 }
    if (!calm) { hero.addEventListener('mousemove', onMove); hero.addEventListener('mouseleave', onLeave) }
    let raf = 0, last = ''
    const tick = () => {
      const y = window.scrollY, vh = window.innerHeight, max = Math.max(1, document.documentElement.scrollHeight - vh)
      mouse.cx += (mouse.x - mouse.cx) * 0.08; mouse.cy += (mouse.y - mouse.cy) * 0.08
      const key = `${y}|${mouse.cx.toFixed(3)}|${mouse.cy.toFixed(3)}`
      if (key !== last) {
        last = key
        setSolid((s) => (s === y > 40 ? s : y > 40))
        el.style.setProperty('--sp', String(y / max))
        if (!calm) {
          el.style.setProperty('--sy', String(Math.min(y, 900)))
          el.style.setProperty('--mx', mouse.cx.toFixed(3)); el.style.setProperty('--my', mouse.cy.toFixed(3))
          el.querySelectorAll('[data-par]').forEach((n) => { const r = n.getBoundingClientRect(); n.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * Number(n.dataset.par)).toFixed(1)) })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); hero.removeEventListener('mousemove', onMove); hero.removeEventListener('mouseleave', onLeave) }
  }, [])

  // Scroll reveal: anything marked .rv fades and rises into place the first time it is seen.
  useEffect(() => {
    const el = root.current
    if (!('IntersectionObserver' in window) || reducedMotion()) { el.querySelectorAll('.rv').forEach((n) => n.classList.add('in')); return undefined }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    el.querySelectorAll('.rv:not(.in)').forEach((n) => io.observe(n))
    return () => io.disconnect()
  }, [quotes.length])

  // Crop slider: advances by itself, pauses on hover/focus, when off-screen, or when the visitor turns it off.
  useEffect(() => {
    const t = track.current
    if (!t) return undefined
    const io = new IntersectionObserver(([e]) => { inView.current = e.isIntersecting }, { threshold: 0.3 })
    io.observe(t)
    const stop = () => { paused.current = true }, go = () => { paused.current = false }
    ;['pointerenter', 'focusin', 'touchstart'].forEach((n) => t.addEventListener(n, stop, { passive: true }))
    ;['pointerleave', 'focusout', 'touchend'].forEach((n) => t.addEventListener(n, go, { passive: true }))
    let id
    if (auto && !reducedMotion()) {
      id = setInterval(() => {
        if (paused.current || !inView.current || document.hidden) return
        const card = t.querySelector('.ls-card')
        if (t.scrollLeft + t.clientWidth >= t.scrollWidth - 8) t.scrollTo({ left: 0, behavior: 'smooth' })
        else t.scrollBy({ left: card.offsetWidth + 26, behavior: 'smooth' })
      }, 4200)
    }
    return () => { clearInterval(id); io.disconnect(); ;['pointerenter', 'focusin', 'touchstart'].forEach((n) => t.removeEventListener(n, stop)); ;['pointerleave', 'focusout', 'touchend'].forEach((n) => t.removeEventListener(n, go)) }
  }, [auto])

  const scrollCards = (dir) => track.current?.scrollBy({ left: dir * Math.max(track.current.clientWidth * 0.8, 300), behavior: 'smooth' })
  // Email goes to sign-up, a mobile number goes to the OTP sign-in (which creates the account if it is new).
  const start = (v) => (e) => {
    e.preventDefault()
    const t = v.trim()
    if (/^\d{10}$/.test(t)) nav(`/login?phone=${t}`)
    else nav(t ? `/register?email=${encodeURIComponent(t)}` : '/register')
  }

  return (
    <div className="ls js" ref={root}>
      <div className="ls-progress" aria-hidden="true"><i /></div>
      <header className={`ls-nav ${solid ? 'solid' : ''}`}>
        <div className="ls-nav-row">
          <Link to="/" aria-label="Lakshmi Agency home" className="ls-logo"><Logo light /></Link>
          <nav className="ls-links" aria-label="Sections"><a href="#crops">Crops</a><a href="#market">Farm-to-Market</a><a href="#why">Why us</a><a href="#how">How it works</a><Link to="/testimonials">Stories</Link><a href="#faq">FAQ</a></nav>
          <div className="ls-nav-r">
            <label className="ls-lang"><span className="sr">Language</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>{Object.entries(languages).map(([k, v]) => <option key={k} value={k}>{k === lang ? k.toUpperCase() : v}</option>)}</select>
            </label>
            <Link to="/login" className="ls-login">Login</Link>
            <Link to="/register" className="ls-signup">Sign Up</Link>
          </div>
        </div>
      </header>

      {/* ---------- hero ---------- */}
      <section className="ls-hero">
        <div className="ls-sky" aria-hidden="true">
          <Cloud className="c1" /><Cloud className="c2" /><Cloud className="c3" /><Cloud className="c4" />
        </div>
        <div className="ls-copy">
          <span className="ls-pill">Free delivery above ₹999</span>
          <h1 aria-label="Everything your farm needs.">{HEADLINE.map((w, i) => <span key={i} className="ls-w" style={{ '--i': i }} aria-hidden="true">{w}{' '}</span>)}</h1>
          <p className="ls-in" style={{ '--i': 5 }}>Seeds, fertilizers and crop protection from licensed brands, delivered to your village. Sell your harvest straight to buyers.</p>
          <form className="ls-form ls-in" style={{ '--i': 6 }} onSubmit={start(contact)}>
            <Icon name="user" size={18} />
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Your email or mobile number" aria-label="Your email or mobile number" autoComplete="email" />
            <button>Get Started <Icon name="arrow" size={16} /></button>
          </form>
        </div>
        <div className="ls-plane" aria-hidden="true"><div className="bob"><Plane /></div></div>
        <div className="ls-bfly" aria-hidden="true"><Butterfly /></div>
        <div className="ls-scenewrap"><FarmHeroScene /></div>
        <Wave fill="#bde3f8" className="hero-wave" />
      </section>

      {/* ---------- numbers ---------- */}
      <section className="ls-stats">
        <div className="ls-stats-card rv" style={d(0)}>
          <Stat to={2000} suffix="+" label="Genuine products" /><Stat to={10} suffix=" lakh+" label="Farmers served" /><Stat to={500} suffix="+" label="Districts delivered to" /><Stat to={4.7} decimals={1} suffix=" / 5" label="Average rating" />
        </div>
      </section>

      {/* ---------- crop slider ---------- */}
      <section className="ls-crops" id="crops">
        <div className="ls-wrap">
          <div className="ls-head rv">
            <div><span className="ls-tag">01. Crops</span><h2>Shop for your crop</h2><p>Pick what you grow and see the inputs that suit it, with prices from licensed brands.</p></div>
            <div className="ls-arrows">
              <button className="ls-auto" onClick={() => setAuto(!auto)} aria-pressed={auto} aria-label={auto ? 'Pause auto-scroll' : 'Play auto-scroll'}>{auto ? 'Pause' : 'Play'}</button>
              <button onClick={() => scrollCards(-1)} aria-label="Previous crops"><Icon name="arrow" size={18} style={{ transform: 'scaleX(-1)' }} /></button>
              <button onClick={() => scrollCards(1)} aria-label="Next crops"><Icon name="arrow" size={18} /></button>
            </div>
          </div>
          <div className="ls-track" ref={track} tabIndex={0} aria-label="Crops">
            {CROP_CARDS.map((c, i) => (
              <Link key={c.slug} to="/register" className="ls-card rv" style={{ ...d(Math.min(i, 3) * 0.1), '--w': `${Math.max(c.pct, 12)}%` }}>
                <img className="ls-card-bg" src={`/img/crops/${c.slug}.jpg`} alt="" loading="lazy" />
                <span className="ls-card-shade" aria-hidden="true" />
                <span className="ls-chip">{c.season}</span>
                <span className="ls-go" aria-hidden="true"><Icon name="arrow" size={20} style={{ transform: 'rotate(-45deg)' }} /></span>
                <div className="ls-card-body">
                  <h3>{c.name}</h3>
                  <span className="ls-from">{c.min ? <>From <b>{inr(c.min)}</b></> : 'Prices on request'}</span>
                  <div className="ls-glass">
                    <div className="ls-quota"><span>Products for {c.name.toLowerCase()}</span><b>{c.count}</b></div>
                    <div className="ls-bar" role="img" aria-label={`${c.count} products suit ${c.name}`}><i /></div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div className="ls-par" data-par="-0.04"><FieldStrip /></div>
      </section>

      {/* ---------- farm-to-market ---------- */}
      <section className="ls-market" id="market">
        <Wave fill="#8cc63f" flip className="mk-wave" />
        <div className="ls-wrap">
          <div className="ls-head ls-head-c rv">
            <span className="ls-tag">02. Farm-to-Market</span>
            <h2>Sell your harvest directly</h2>
            <p>Skip the middleman. List your produce and connect with the people who buy it, all in one place.</p>
          </div>
          <MarketBoard />
        </div>
      </section>

      {/* ---------- why: soil ---------- */}
      <section className="ls-why" id="why">
        <SoilTop />
        <div className="ls-wrap">
          <div className="ls-head ls-head-lt rv">
            <div><span className="ls-tag">03. Features</span><h2>Why Lakshmi Agency?</h2></div>
            <p>Farm inputs made simple and safe: the right product, the right information, and a doorstep delivery you can count on.</p>
          </div>
          <div className="ls-feats">
            {FEATURES.map(([ic, t, dsc], i) => (
              <div key={t} className="ls-feat rv" style={d(i * 0.14)}><span className="ls-badge"><Icon name={ic} size={30} /></span><h3>{t}</h3><p>{dsc}</p></div>
            ))}
          </div>
        </div>
        <div className="ls-par" data-par="-0.03"><SoilBottom /></div>
      </section>

      {/* ---------- how it works ---------- */}
      <section className="ls-how" id="how">
        <div className="ls-wrap">
          <div className="ls-head ls-head-c rv"><span className="ls-tag">04. Process</span><h2>From your crop to your doorstep</h2><p>No confusing terms. Just choose, order and receive.</p></div>
          <div className="ls-steps rv" style={d(0.1)}>
            {STEPS.map(([ic, t, dsc, chip], n) => (
              <div key={t} className="ls-step" style={{ '--i': n }}>
                <span className="ls-num" aria-hidden="true">0{n + 1}</span>
                <span className="ls-sic"><Icon name={ic} size={28} /></span>
                <small className="ls-stepno">Step {n + 1}</small>
                <h3>{t}</h3>
                <p>{dsc}</p>
                <span className="ls-stepnote"><Icon name="check" size={14} /> {chip}</span>
              </div>
            ))}
          </div>
          <div className="ls-how-cta rv" style={d(0.3)}>
            <Link to="/register" className="ls-primary">Create free account <Icon name="arrow" size={16} /></Link>
            <span>Free to join. Browse the store once you sign in.</span>
          </div>
        </div>
      </section>

      {/* ---------- stories ---------- */}
      <section className="ls-stories">
        <div className="ls-wrap">
          <div className="ls-head ls-head-c rv"><span className="ls-tag">05. Stories</span><h2>Trusted by farmers across India</h2></div>
          <div className="ls-quotes">
            {quotes.slice(0, 3).map((q, i) => (
              <figure key={q.name} className="ls-quote rv" style={d(i * 0.12)}>
                <blockquote>“{q.text}”</blockquote>
                <figcaption><i>{q.name[0]}</i><span><b>{q.name}</b><small>{q.place || q.crop || 'Farmer'}</small></span></figcaption>
              </figure>
            ))}
          </div>
          <div className="rv" style={{ ...d(0.1), textAlign: 'center', marginTop: 30 }}><Link to="/testimonials" className="ls-ghost">Read more farmer stories <Icon name="arrow" size={16} /></Link></div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="ls-faq" id="faq">
        <div className="ls-wrap ls-faq-grid">
          <aside className="ls-faq-side rv">
            <div className="ls-head ls-faq-head"><span className="ls-tag">06. Questions</span><h2>Common questions</h2><p>Quick answers about accounts, products, selling and delivery.</p></div>
            <div className="ls-faq-help">
              <span className="ls-faq-ic"><Icon name="headset" size={24} /></span>
              <b>Still have a question?</b>
              <p>Call or WhatsApp our team, 7 days a week.</p>
              <a className="ls-primary" href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`} target="_blank" rel="noopener noreferrer">Chat on WhatsApp <Icon name="arrow" size={16} /></a>
              <a className="ls-call" href={SUPPORT_TEL}><Icon name="phone" size={16} /> Call +91 {SUPPORT_PHONE}</a>
            </div>
          </aside>
          <div className="ls-faq-list">
            {FAQ.map(([q, a], i) => (
              <details key={q} name="faq" open={i === 0} className="rv" style={d(i * 0.07)}>
                <summary><em>{String(i + 1).padStart(2, '0')}</em><b>{q}</b><span aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- closing call to action ---------- */}
      <section className="ls-final">
        <div className="ls-sky" aria-hidden="true"><Cloud className="c1" /><Cloud className="c3" /></div>
        <div className="ls-copy rv">
          <h2>Ready for this season?</h2>
          <p>Create a free account in a minute. Sign in with your email or mobile number.</p>
          <form className="ls-form" onSubmit={start(cta2)}>
            <Icon name="user" size={18} />
            <input value={cta2} onChange={(e) => setCta2(e.target.value)} placeholder="Your email or mobile number" aria-label="Your email or mobile number" />
            <button>Get Started <Icon name="arrow" size={16} /></button>
          </form>
          <p className="ls-small">Free to join · No hidden charges · <Link to="/login">I already have an account</Link></p>
        </div>
      </section>

      <footer className="ls-foot">
        <div className="ls-wrap">
          <div className="ls-foot-grid">
            <div><Logo light /><p>Farm inputs delivered to your village, and a direct route from your harvest to buyers. Genuine brands, clear safety information and farmer-first support.</p></div>
            <div><h4>Store</h4><Link to="/register">Browse products</Link><Link to="/register">Deals</Link><Link to="/register">Equipment rental</Link></div>
            <div><h4>Account</h4><Link to="/login">Login</Link><Link to="/register">Create account</Link><Link to="/register">Farm-to-Market</Link></div>
            <div><h4>More</h4><Link to="/testimonials">Farmer stories</Link><a href="#faq">FAQ</a></div>
          </div>
          <p className="ls-copyr">© 2026 Lakshmi Agency demo. Crop-protection products must be used as per the label and local regulations. Content here is educational and not a substitute for advice from your agriculture officer.</p>
        </div>
      </footer>
      <WhatsAppButton />
    </div>
  )
}
