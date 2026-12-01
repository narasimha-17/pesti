import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Empty } from '../components/ui'
import Icon, { ProductArt } from '../components/Icon'
import FeedbackModal, { useFeedback } from '../components/FeedbackModal'
import { products as catalog } from '../data/mock'

// Seller details printed on the invoice. Fill in the blanks (address, phone, GSTIN) before going live;
// empty fields are simply left off the invoice.
const SELLER = { name: 'Lakshmi Agency', tagline: 'Fertilizers, crop protection, seeds & farm equipment', address: '', phone: '', gstin: '' }

// Receipt (totals, coupon, payment, ETA) is saved by the checkout page when the order is placed.
const readReceipt = (number) => { try { return JSON.parse(localStorage.getItem(`agm_receipt_${number}`)) } catch { return null } }

const fmtDate = (d, withTime) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) })
const STAGES = [['placed', 'Order placed', 'box'], ['confirmed', 'Confirmed', 'check'], ['shipped', 'Shipped', 'truck'], ['delivered', 'Delivered', 'home']]

// Celebration art: green check surrounded by confetti (leaves, hearts, squiggles, squares).
function Celebrate() {
  const c = (d) => ({ '--d': `${d}s` })
  return (
    <svg className="oc-art" viewBox="0 0 360 250" role="img" aria-label="Order confirmed">
      <g className="cf" style={c(0.35)}><path d="M70 92c-8-24 4-44 30-48 6 26-4 46-30 48z" fill="#7ddc4b" /><path d="M72 90c8-14 16-26 26-42" stroke="#3f9a2e" strokeWidth="2" fill="none" /></g>
      <g className="cf" style={c(0.45)}><path d="M285 76c-14-14-30 4-12 18l12 10 12-10c18-14 2-32-12-18z" fill="#f0508b" transform="translate(0 -22) scale(1.05)" /></g>
      <g className="cf" style={c(0.55)}><path d="M178 26c10-10 20 10 30 0s20 10 30 0" stroke="#3b82f6" strokeWidth="7" strokeLinecap="round" fill="none" transform="translate(-48 -6) rotate(70 200 26)" /></g>
      <g className="cf" style={c(0.5)}><path d="M82 118c10-26 40-32 60-18" stroke="#3b82f6" strokeWidth="8" strokeLinecap="round" fill="none" transform="translate(-10 -28)" /></g>
      <g className="cf" style={c(0.6)}><rect x="128" y="30" width="16" height="16" rx="3" fill="#f97316" transform="rotate(20 136 38)" /></g>
      <g className="cf" style={c(0.65)}><rect x="300" y="110" width="14" height="14" rx="3" fill="#84dd4a" transform="rotate(25 307 117)" /></g>
      <g className="cf" style={c(0.7)}><rect x="52" y="150" width="15" height="15" rx="3" fill="#f6a7b4" transform="rotate(25 60 158)" /></g>
      <g className="cf" style={c(0.75)}><rect x="292" y="192" width="14" height="14" rx="3" fill="#f6a7b4" transform="rotate(20 299 199)" /></g>
      <g className="cf" style={c(0.5)}><circle cx="58" cy="196" r="19" fill="#fbbf24" /><path d="M49 196q9 9 18 0" stroke="#7a4a00" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="51" cy="189" r="2.4" fill="#7a4a00" /><circle cx="65" cy="189" r="2.4" fill="#7a4a00" /></g>
      <g className="cf" style={c(0.6)}><circle cx="318" cy="150" r="17" fill="#fbbf24" /><path d="M310 152q8 8 16 0" stroke="#7a4a00" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="312" cy="145" r="2.2" fill="#7a4a00" /><circle cx="324" cy="145" r="2.2" fill="#7a4a00" /></g>
      <g className="cf" style={c(0.8)}><path d="M236 198c34 4 48 28 44 56" stroke="#f0508b" strokeWidth="10" strokeLinecap="round" fill="none" transform="translate(-4 -52)" /></g>
      <g className="cf" style={c(0.7)}><circle cx="128" cy="206" r="14" fill="#f0508b" /><path d="M136 196c8-8 14-8 20-4" stroke="#f0508b" strokeWidth="3" fill="none" strokeLinecap="round" /></g>
      <g className="oc-pop">
        <circle cx="180" cy="125" r="64" fill="#0fbf83" />
        <path className="oc-tick" d="M150 126l22 22 40-46" stroke="#fff" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
    </svg>
  )
}

export default function OrderConfirmed() {
  const { number } = useParams()
  const loc = useLocation()
  const nav = useNavigate()
  const { user } = useApp()
  const fresh = !!loc.state?.fresh // just placed, so celebrate
  const { data: orders, isLoading } = useQuery({ queryKey: ['orders'], queryFn: api.orders, enabled: !loc.state?.order })
  const order = loc.state?.order || orders?.find((o) => o.number === number)
  const saved = readReceipt(number)
  const fb = useFeedback()[number]
  const [rating, setRating] = useState(false) // feedback sheet open
  useEffect(() => { if (order && loc.hash === '#track') document.getElementById('track')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [order, loc.hash])

  if (!order) {
    return isLoading
      ? <div className="container pad"><div className="skeleton" style={{ minHeight: 360 }} /></div>
      : <div className="container"><Empty icon="box" title="Order not found"><Link to="/account?tab=orders">Go to my orders</Link></Empty></div>
  }

  const items = order.items || []
  const rows = items.map((it) => ({ ...it, amount: it.price * it.qty }))
  const itemsTotal = rows.reduce((s, r) => s + r.amount, 0)
  // Full breakdown if the receipt was saved at checkout; otherwise infer what we can from the order total.
  const adj = order.total - itemsTotal
  const r = saved || {
    subtotal: itemsTotal,
    discount: adj < 0 ? -adj : 0,
    shipping: adj > 0 ? adj : 0,
    tax: Math.round(((itemsTotal + Math.min(adj, 0)) * 0.18) / 1.18),
    total: order.total,
  }
  const taxable = r.subtotal - r.discount - r.tax
  const units = rows.reduce((s, x) => s + x.qty, 0)
  const addr = order.address || {}
  const cancelled = order.status === 'cancelled'
  const stage = Math.max(0, STAGES.findIndex(([k]) => k === order.status))
  const placedOn = saved?.placedAt || order.date
  const invoiceNo = `INV-${number}`

  const print = () => {
    const prev = document.title
    document.title = `Invoice-${number}` // becomes the suggested PDF file name
    window.print()
    document.title = prev
  }

  return (
    <div className="oc">
      <div className="container oc-wrap">
        <section className="oc-hero no-print">
          {fresh ? <Celebrate /> : null}
          <h1>{fresh ? 'Order confirmed!' : `Order ${number}`}</h1>
          <p className="muted">{fresh ? <>Thank you{user?.name ? `, ${user.name.split(' ')[0]}` : ''}! We'll confirm shortly by SMS/WhatsApp.</> : <>Placed on {fmtDate(placedOn)}</>}</p>
          <div className="oc-chips">
            <div><small>Order number</small><b>{number}</b></div>
            {saved?.eta && <div><small>Estimated delivery</small><b>{saved.eta}</b></div>}
            {saved?.pay && <div><small>Payment</small><b>{saved.pay}</b></div>}
            <div><small>Order total</small><b>{inr(order.total)}</b></div>
          </div>
        </section>

        <section className="oc-card no-print" aria-label="Order details">
          <header className="ock-head">
            <div><span className="ock-eyebrow">Order {number}</span><h2>Your order</h2></div>
            <span className={`ock-status s-${cancelled ? 'cancelled' : STAGES[stage][0]}`}><i />{cancelled ? 'Cancelled' : STAGES[stage][1]}</span>
          </header>

          {!cancelled && <div className="ock-trackwrap" id="track">
            <ol className="ock-track" aria-label="Order status">
              {STAGES.map(([k, label, icon], i) => (
                <li key={k} className={i < stage ? 'done' : i === stage ? 'now' : ''} aria-current={i === stage ? 'step' : undefined}>
                  <i><Icon name={i < stage ? 'check' : icon} size={18} /></i>
                  <b>{label}</b>
                  <small>{i === 0 ? fmtDate(placedOn) : i === 1 ? (stage >= 1 ? 'Confirmed by store' : 'Awaiting store') : i === 2 ? (stage >= 2 ? 'On the way' : 'Soon') : (stage >= 3 ? 'Delivered' : saved?.eta ? `By ${saved.eta}` : 'Pending')}</small>
                </li>
              ))}
            </ol>
            <div className="ock-line" aria-hidden="true"><u style={{ width: `${(stage / (STAGES.length - 1)) * 100}%` }} /></div>
          </div>}

          <div className="ock-body">
            <div className="ock-items">
              <h3>Items <span>{units}</span></h3>
              <ul>
                {rows.map((it, n) => {
                  const prod = catalog.find((x) => x.name === it.name)
                  return (
                    <li key={n}>
                      <div className="ock-thumb">{prod ? <Link to={`/product/${prod.slug}`} aria-label={it.name}><ProductArt p={prod} /></Link> : <Icon name="leaf" size={26} />}</div>
                      <div className="ock-info">
                        <b>{prod ? <Link to={`/product/${prod.slug}`}>{it.name}</Link> : it.name}</b>
                        <span><em>{it.pack}</em> {inr(it.price)} each</span>
                      </div>
                      <span className="ock-qty">Qty {it.qty}</span>
                      <b className="ock-amt">{inr(it.amount)}</b>
                    </li>
                  )
                })}
              </ul>
            </div>

            <aside className="ock-side">
              <div className="ock-box">
                <h4><Icon name="pin" size={16} /> Delivering to</h4>
                <b>{addr.name || user?.name}</b>
                <p>{[addr.line1, addr.village, addr.district, addr.state].filter(Boolean).join(', ')}{addr.pincode ? ` – ${addr.pincode}` : ''}</p>
                {addr.phone && <p>Phone: {addr.phone}</p>}
                {saved?.eta && <span className="ock-eta"><Icon name="truck" size={14} /> Arrives by {saved.eta}</span>}
              </div>
              <div className="ock-box ock-sum">
                <h4><Icon name="receipt" size={16} /> Payment summary</h4>
                <dl>
                  <dt>Subtotal</dt><dd>{inr(r.subtotal)}</dd>
                  {r.discount > 0 && <><dt className="g">Discount{saved?.coupon ? ` (${saved.coupon})` : ''}</dt><dd className="g">−{inr(r.discount)}</dd></>}
                  <dt>Delivery</dt><dd>{r.shipping ? inr(r.shipping) : 'FREE'}</dd>
                  <dt className="t">Total</dt><dd className="t">{inr(r.total)}</dd>
                </dl>
                {saved?.pay && <p className="ock-pay">Payment method: <b>{saved.pay}</b></p>}
              </div>
            </aside>
          </div>

          <footer className="oc-actions">
            <button className="btn ghost" onClick={print}><Icon name="receipt" size={18} /> Print invoice</button>
            {order.status === 'delivered'
              ? <button className="btn" onClick={() => setRating(true)}><Icon name="star" size={17} fill /> {fb ? `Your rating: ${fb.rating}/5 · Edit` : 'Give feedback'}</button>
              : cancelled ? null : <button className="btn" onClick={() => document.getElementById('track')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Icon name="truck" size={17} /> Track order</button>}
            <Link className="btn ghost" to="/account?tab=orders">My orders</Link>
            <button className="btn ghost" onClick={() => nav('/products')}>Continue shopping <Icon name="arrow" size={16} /></button>
          </footer>
        </section>

        {rating && <FeedbackModal order={order} existing={fb} onClose={() => setRating(false)} />}

        <article className="invoice-sheet" aria-label={`Invoice ${invoiceNo}`}>
          <header className="inv-head">
            <div>
              <h2>{SELLER.name}</h2>
              <p>{SELLER.tagline}</p>
              {SELLER.address && <p>{SELLER.address}</p>}
              {SELLER.phone && <p>Phone: {SELLER.phone}</p>}
              {SELLER.gstin && <p>GSTIN: {SELLER.gstin}</p>}
            </div>
            <div className="inv-title"><h1>INVOICE</h1><dl>
              <dt>Invoice no.</dt><dd>{invoiceNo}</dd>
              <dt>Order no.</dt><dd>{number}</dd>
              <dt>Date</dt><dd>{fmtDate(placedOn)}</dd>
              {saved?.pay && <><dt>Payment</dt><dd>{saved.pay}</dd></>}
            </dl></div>
          </header>

          <div className="inv-parties">
            <div><h4>Billed to</h4><b>{addr.name || user?.name}</b>{addr.phone && <span>Phone: {addr.phone}</span>}<span>{[addr.line1, addr.village, addr.district, addr.state].filter(Boolean).join(', ')}{addr.pincode ? ` – ${addr.pincode}` : ''}</span></div>
            <div><h4>Shipped to</h4><b>{addr.name || user?.name}</b><span>{[addr.line1, addr.village, addr.district, addr.state].filter(Boolean).join(', ')}{addr.pincode ? ` – ${addr.pincode}` : ''}</span>{saved?.ship && <span>Delivery: {saved.ship === 'express' ? 'Express' : 'Standard'}{saved.eta ? `, by ${saved.eta}` : ''}</span>}</div>
          </div>

          <table className="inv-table">
            <thead><tr><th>#</th><th>Item</th><th>Pack</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {rows.map((it, n) => <tr key={n}><td>{n + 1}</td><td>{it.name}</td><td>{it.pack}</td><td className="num">{it.qty}</td><td className="num">{inr(it.price)}</td><td className="num">{inr(it.amount)}</td></tr>)}
            </tbody>
          </table>

          <div className="inv-bottom">
            <p className="inv-note">{units} unit{units === 1 ? '' : 's'} across {rows.length} line item{rows.length === 1 ? '' : 's'}. Prices include GST at 18%.{saved?.pay === 'Cash on delivery' && <> <b>Amount payable on delivery: {inr(r.total)}.</b></>}</p>
            <dl className="inv-totals">
              <dt>Subtotal</dt><dd>{inr(r.subtotal)}</dd>
              {r.discount > 0 && <><dt>Discount{saved?.coupon ? ` (${saved.coupon})` : ''}</dt><dd>−{inr(r.discount)}</dd></>}
              <dt>Delivery</dt><dd>{r.shipping ? inr(r.shipping) : 'FREE'}</dd>
              <dt className="sub">Taxable value</dt><dd className="sub">{inr(taxable)}</dd>
              <dt className="sub">CGST (9%)</dt><dd className="sub">{inr(Math.round(r.tax / 2))}</dd>
              <dt className="sub">SGST (9%)</dt><dd className="sub">{inr(r.tax - Math.round(r.tax / 2))}</dd>
              <dt className="grand">Total</dt><dd className="grand">{inr(r.total)}</dd>
            </dl>
          </div>

          <footer className="inv-foot">
            <p>Thank you for shopping with {SELLER.name}.</p>
            <p>This is a computer-generated invoice and does not require a signature.</p>
          </footer>
        </article>
      </div>
    </div>
  )
}
