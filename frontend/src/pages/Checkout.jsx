import { useEffect, useState } from 'react'
import { productHref } from '../data/nursery'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { calcTotals, couponText, EXPRESS_FEE, useApp } from '../lib/store'
import { complianceConfig } from '../data/mock'
import { Empty, Field, Modal } from '../components/ui'
import Icon, { ProductArt } from '../components/Icon'
import { Summary } from './Cart'
import { api, call, inr } from '../lib/api'

const PAYMENTS = [
  ['upi', 'UPI', 'Google Pay, PhonePe, Paytm or any UPI app'],
  ['card', 'Credit / Debit card', 'Visa, Mastercard, RuPay'],
  ['netbanking', 'Net banking', 'All major Indian banks'],
  ['wallet', 'Wallets', 'Paytm, PhonePe, Mobikwik, FreeCharge'],
  ['cod', 'Cash on delivery', 'Pay when your order arrives'],
]
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'Kotak Mahindra Bank']
const WALLETS = ['Paytm', 'PhonePe', 'Mobikwik', 'FreeCharge']

const dateIn = (days) => new Date(Date.now() + days * 864e5).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const group4 = (v) => v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim()
const fmtExp = (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }
const addrOk = (a) => a.name.trim().length >= 2 && /^[6-9]\d{9}$/.test(a.phone) && a.line1.trim() && a.district.trim() && a.state.trim() && /^\d{6}$/.test(a.pincode)

// The delivery address lives in the user's profile. This sheet edits it there (like changing location in Zepto).
function AddressModal({ user, fallbackPin, onClose, onSaved }) {
  const { login, toast } = useApp()
  const a0 = user.address || {}
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '', line1: a0.line1 || '', district: a0.district || '', state: a0.state || '', pincode: a0.pincode || fallbackPin || '' })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (ev) => {
    ev.preventDefault(); setBusy(true)
    const e = {}
    if (f.name.trim().length < 2) e.name = 'Enter full name'
    if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a valid 10-digit mobile number'
    if (f.line1.trim().length < 3) e.line1 = 'Enter house no., street and village'
    if (f.district.trim().length < 2) e.district = 'Required'
    if (f.state.trim().length < 2) e.state = 'Required'
    const r = await api.pincode(f.pincode)
    if (!r.ok) e.pincode = r.msg
    if (complianceConfig.restrictedStates.includes(f.state)) e.state = 'Some items cannot be delivered to this state'
    setErr(e)
    if (Object.keys(e).length) { setBusy(false); return }
    try {
      const u = await call('/auth/profile', { name: f.name.trim(), phone: f.phone, address: { line1: f.line1.trim(), district: f.district.trim(), state: f.state.trim(), pincode: f.pincode } }, 'PATCH')
      login(u); toast('Delivery address saved to your profile'); onSaved(u)
    } catch (x) { setErr({ form: x.message }); setBusy(false) }
  }
  return (
    <Modal onClose={onClose} label="Delivery address">
      <h3 style={{ marginTop: 0 }}>{user.address?.line1 ? 'Change delivery address' : 'Add delivery address'}</h3>
      <p className="muted" style={{ marginTop: -6 }}>This is saved to your profile, so you won't need to type it again next time.</p>
      <form className="form" onSubmit={save} noValidate>
        <div className="two"><Field label="Full name" error={err.name}><input value={f.name} onChange={set('name')} autoComplete="name" /></Field><Field label="Mobile" error={err.phone}><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} inputMode="numeric" autoComplete="tel" /></Field></div>
        <Field label="House no., street, village" error={err.line1}><input value={f.line1} onChange={set('line1')} autoComplete="address-line1" /></Field>
        <div className="two"><Field label="District" error={err.district}><input value={f.district} onChange={set('district')} /></Field><Field label="State" error={err.state}><input value={f.state} onChange={set('state')} /></Field></div>
        <div style={{ maxWidth: 260 }}><Field label="Pincode" error={err.pincode}><input value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" /></Field></div>
        {err.form && <div className="err" role="alert">{err.form}</div>}
        <button className="btn block" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
      </form>
    </Modal>
  )
}

export default function Checkout() {
  const { selCart, setQty, removeSelected, user, toast, pincode, coupon, setCoupon, couponList, findCoupon, buyNow, setBuyNow } = useApp()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const isBuy = sp.get('buy') === '1' // "Buy now": check out just this one item, leave the cart alone
  const items = isBuy ? (buyNow ? [buyNow] : []) : selCart // cart checkout covers the ticked items only

  // Delivery address always comes from the profile.
  const p = user?.address || {}
  const addr = { name: user?.name || '', phone: user?.phone || '', line1: p.line1 || '', district: p.district || '', state: p.state || '', pincode: p.pincode || '' }
  const hasAddr = !!addrOk(addr)
  const [editAddr, setEditAddr] = useState(false)

  const [active, setActive] = useState(0) // current step in the pipeline
  const [reached, setReached] = useState(0) // furthest step unlocked so far
  const [eta, setEta] = useState(null)
  const [ship, setShip] = useState('standard')
  const [code, setCode] = useState('')
  const [cErr, setCErr] = useState('')
  const [pay, setPay] = useState('upi')
  const [upi, setUpi] = useState('')
  const [card, setCard] = useState({ num: '', name: '', exp: '', cvv: '' })
  const [bank, setBank] = useState('')
  const [wallet, setWallet] = useState('')
  const [acks, setAcks] = useState([])
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    if (!/^[1-9]\d{5}$/.test(addr.pincode)) { setEta(null); return }
    api.pincode(addr.pincode).then((r) => live && setEta(r))
    return () => { live = false }
  }, [addr.pincode])

  const regulated = items.filter((l) => l.product.regulated)
  const steps = [{ id: 'address', label: 'Address' }, { id: 'review', label: 'Review' }, { id: 'offers', label: 'Offers' }, ...(regulated.length ? [{ id: 'confirm', label: 'Confirm' }] : []), { id: 'payment', label: 'Payment' }]
  const cur = Math.min(active, steps.length - 1)
  const cpn = coupon && findCoupon(coupon)
  const t = calcTotals(items, cpn, ship === 'express')
  const stdDays = eta?.ok ? eta.days : null
  const expDays = stdDays ? Math.max(1, stdDays - 2) : null
  const etaDays = ship === 'express' ? expDays : stdDays

  if (!items.length) return <div className="container"><Empty icon="cart" title="Nothing to check out"><Link to="/products">Continue shopping</Link></Empty></div>

  const changeQty = (vid, q) => {
    if (!isBuy) return setQty(vid, q)
    if (q <= 0) return setBuyNow(null)
    setBuyNow({ ...buyNow, qty: Math.min(q, buyNow.variant.stock) })
  }
  const applyCode = (raw) => {
    const c = String(raw).trim().toUpperCase()
    const d = findCoupon(c)
    if (!d) return setCErr('This coupon code is not valid')
    if (t.subtotal < d.min) return setCErr(`Add items worth ${inr(d.min - t.subtotal)} more to use ${c}`)
    setCoupon(c); setCode(''); setCErr(''); toast(`Coupon ${c} applied`)
  }
  const scrollTo = (sel) => setTimeout(() => document.querySelector(sel)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60)

  const validateStep = async (id) => {
    const e = {}
    if (id === 'address') {
      if (!hasAddr) e.address = 'Add your delivery address to continue'
      else {
        const r = await api.pincode(addr.pincode)
        if (!r.ok) e.address = r.msg
        else if (complianceConfig.restrictedStates.includes(addr.state)) e.address = 'Some items cannot be delivered to this state'
      }
    }
    if (id === 'confirm' && acks.length < complianceConfig.confirmations.length) e.acks = 'Please accept all confirmations to buy regulated products'
    if (id === 'payment') {
      if (pay === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upi.trim())) e.upi = 'Enter a valid UPI ID, like name@bank'
      if (pay === 'card') {
        const digits = card.num.replace(/\s/g, '')
        if (digits.length < 13 || digits.length > 19) e.cnum = 'Enter a valid card number'
        if (card.name.trim().length < 2) e.cname = 'Enter the name on the card'
        const m = card.exp.match(/^(0[1-9]|1[0-2])\/(\d{2})$/)
        if (!m) e.cexp = 'Use MM/YY'
        else if (new Date(2000 + Number(m[2]), Number(m[1]), 0, 23, 59) < new Date()) e.cexp = 'This card has expired'
        if (!/^\d{3,4}$/.test(card.cvv)) e.ccvv = 'Enter CVV'
      }
      if (pay === 'netbanking' && !bank) e.bank = 'Choose your bank'
      if (pay === 'wallet' && !wallet) e.wallet = 'Choose a wallet'
    }
    return e
  }

  const place = async () => {
    try {
      const o = await call('/orders', { items: items.map((l) => ({ name: l.product.name, pack: l.variant.pack, qty: l.qty, price: l.variant.price, variantId: l.variant.id })), address: addr, total: t.total, payment: PAYMENTS.find((x) => x[0] === pay)[1], delivery: ship, coupon: t.discount > 0 ? coupon : null })
      // Card details are validated here only; they are never stored or sent anywhere (no payment gateway in this demo).
      // Keep the full price breakdown for the invoice (the order record itself only stores the total).
      try { localStorage.setItem(`agm_receipt_${o.number}`, JSON.stringify({ subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, tax: t.tax, total: t.total, coupon: t.discount > 0 ? coupon : null, pay: PAYMENTS.find((x) => x[0] === pay)[1], ship, eta: etaDays ? dateIn(etaDays) : null, placedAt: new Date().toISOString() })) } catch { /* private mode */ }
      if (isBuy) setBuyNow(null); else removeSelected()
      setCoupon(null)
      qc.invalidateQueries({ queryKey: ['orders'] })
      nav(`/order/${o.number}`, { state: { fresh: true, order: o }, replace: true })
    } catch (x) { toast(x.message); setBusy(false) }
  }

  // Runs the current step's check, then moves down the pipeline (or places the order on the last step).
  const advance = async (ev) => {
    ev?.preventDefault()
    if (busy) return
    setBusy(true)
    const id = steps[cur].id
    const e = await validateStep(id)
    setErr(e)
    if (Object.keys(e).length) {
      setBusy(false)
      if (e.address && !hasAddr) setEditAddr(true)
      else scrollTo('.err')
      return
    }
    if (id === 'payment') return place()
    setBusy(false)
    setActive(cur + 1); setReached((r) => Math.max(r, cur + 1))
    scrollTo(`#step-${cur + 1}`)
  }

  const status = (i) => (i === cur ? 'active' : i <= reached ? 'done' : 'todo')
  const section = (i, title, summary, body, cta) => (
    <section key={steps[i].id} id={`step-${i}`} className={`card pad ck-sec ${status(i)}`}>
      <div className="step-h">
        <i>{status(i) === 'done' ? <Icon name="check" size={16} /> : i + 1}</i>
        <h3>{title}</h3>
        {status(i) === 'done' && <button type="button" className="ck-edit" onClick={() => { setErr({}); setActive(i) }} aria-label={`Change ${title}`}><Icon name="edit" size={15} /> Change</button>}
      </div>
      {status(i) === 'done' && <div className="ck-summary">{summary}</div>}
      {status(i) === 'active' && <>{body}<button type="submit" className="btn ck-next" disabled={busy}>{busy ? 'Please wait…' : cta}</button></>}
    </section>
  )

  const last = cur === steps.length - 1
  const idx = (id) => steps.findIndex((s) => s.id === id)
  const addrLine = hasAddr ? `${addr.line1}, ${addr.district}, ${addr.state} – ${addr.pincode}` : ''

  return (
    <div className="container">
      <div className="ck-top">
        <h1 style={{ margin: 0 }}>{isBuy ? 'Buy now' : 'Checkout'} <small className="muted" style={{ fontSize: '.95rem', fontWeight: 600 }}>· {t.count} item{t.count > 1 ? 's' : ''}</small></h1>
        <button type="button" className="loc-chip" onClick={() => setEditAddr(true)} aria-label="Change delivery address">
          <Icon name="pin" size={18} />
          <span><small>{hasAddr ? `Delivering to ${addr.name.split(' ')[0]}` : 'No delivery address'}</small><b>{hasAddr ? `${addr.line1}, ${addr.district} ${addr.pincode}` : 'Add an address'}</b></span>
          <i><Icon name="edit" size={14} /></i>
        </button>
      </div>

      <ol className="ck-pipe" aria-label="Checkout progress">
        {steps.map((s, i) => (
          <li key={s.id} className={status(i)}>
            <button type="button" disabled={i > reached} onClick={() => { setErr({}); setActive(i) }} aria-current={i === cur ? 'step' : undefined}>
              <i>{status(i) === 'done' ? <Icon name="check" size={14} /> : i + 1}</i><span>{s.label}</span>
            </button>
          </li>
        ))}
      </ol>

      <form className="cart" onSubmit={advance} noValidate>
        <div className="form">
          {section(idx('address'), 'Delivery address',
            <><b>{addr.name}</b> · {addr.phone}<br />{addrLine}{etaDays && <><br /><span className="ck-eta">Delivery by {dateIn(etaDays)}</span></>}</>,
            <>
              {hasAddr ? (
                <div className="ck-addr">
                  <Icon name="pin" size={20} />
                  <div><b>{addr.name} · {addr.phone}</b><span>{addrLine}</span>{etaDays && <span className="ck-eta">Delivery by {dateIn(etaDays)}</span>}</div>
                  <button type="button" className="ck-edit" onClick={() => setEditAddr(true)} aria-label="Change delivery address"><Icon name="edit" size={15} /> Change</button>
                </div>
              ) : (
                <div className="ck-addr empty">
                  <Icon name="pin" size={20} />
                  <div><b>No delivery address on your profile</b><span>Add one once and we'll use it for every order.</span></div>
                  <button type="button" className="btn sm" onClick={() => setEditAddr(true)}>Add address</button>
                </div>
              )}
              {err.address && <div className="err" role="alert">{err.address}</div>}
            </>,
            'Deliver here & continue')}

          {section(idx('review'), 'Review items & delivery',
            <>{t.count} item{t.count > 1 ? 's' : ''} · {ship === 'express' ? 'Express' : 'Standard'} delivery{etaDays ? ` · by ${dateIn(etaDays)}` : ''}</>,
            <>
              {items.map((l) => (
                <div className="line" key={l.variant.id}>
                  <Link to={productHref(l.product)} className="pimg"><ProductArt p={l.product} /></Link>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <Link to={productHref(l.product)}><b>{l.product.name}</b></Link>
                    <div className="muted" style={{ fontSize: '.85rem' }}>{l.product.brand} · {l.variant.pack}</div>
                    <div><span className="price" style={{ fontSize: '1.1rem' }}>{inr(l.variant.price)}</span>{l.variant.mrp > l.variant.price && <span className="mrp"> {inr(l.variant.mrp)}</span>}</div>
                    {etaDays && <div className="ck-eta">Delivery by {dateIn(etaDays)}</div>}
                  </div>
                  <div className="qty"><button type="button" onClick={() => changeQty(l.variant.id, l.qty - 1)} aria-label="Decrease"><Icon name="minus" size={16} /></button><span>{l.qty}</span><button type="button" onClick={() => changeQty(l.variant.id, l.qty + 1)} aria-label="Increase" disabled={l.qty >= l.variant.stock}><Icon name="plus" size={16} /></button></div>
                  <b style={{ minWidth: 74, textAlign: 'right' }}>{inr(l.variant.price * l.qty)}</b>
                  <button type="button" className="btn ghost sm" onClick={() => changeQty(l.variant.id, 0)} aria-label={`Remove ${l.product.name}`}><Icon name="trash" size={16} /></button>
                </div>
              ))}
              <b style={{ display: 'block', margin: '18px 0 10px', fontSize: '.9rem' }}>Choose a delivery speed</b>
              <div className="form" style={{ gap: 10 }} role="radiogroup" aria-label="Delivery speed">
                <label className={`opt ${ship === 'standard' ? 'on' : ''}`}>
                  <input type="radio" name="ship" checked={ship === 'standard'} onChange={() => setShip('standard')} />
                  <div><b><Icon name="truck" size={16} /> Standard delivery · {t.subtotal >= 999 ? 'FREE' : inr(60)}</b><small>{stdDays ? `Arrives by ${dateIn(stdDays)} (${stdDays} days)` : 'Add a delivery address to see the date'}{t.subtotal < 999 && ' · Free on orders of ₹999+'}</small></div>
                </label>
                <label className={`opt ${ship === 'express' ? 'on' : ''}`}>
                  <input type="radio" name="ship" checked={ship === 'express'} onChange={() => setShip('express')} />
                  <div><b><Icon name="truck" size={16} /> Express delivery · {inr(EXPRESS_FEE)}</b><small>{expDays ? `Arrives by ${dateIn(expDays)}` : 'Faster dispatch and priority handling'}</small></div>
                </label>
              </div>
            </>,
            'Continue')}

          {section(idx('offers'), 'Coupons & offers',
            cpn && t.discount > 0 ? <><b>{cpn.code}</b> applied · you save {inr(t.discount)}</> : 'No coupon applied',
            <>
              <div className="pin-row">
                <input placeholder="Enter coupon code" value={code} onChange={(e) => { setCode(e.target.value); setCErr('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode(code) } }} aria-label="Coupon code" />
                <button type="button" className="btn sm" style={{ minHeight: 48 }} onClick={() => applyCode(code)} disabled={!code.trim()}>Apply</button>
              </div>
              {cErr && <div className="err" role="alert">{cErr}</div>}
              {cpn && t.discount > 0 && <div className="notice info" style={{ marginTop: 12 }}><Icon name="check" size={18} /><div><b>{cpn.code}</b> applied. You save {inr(t.discount)}. <button type="button" className="link-btn" onClick={() => setCoupon(null)}>Remove</button></div></div>}
              {cpn && t.discount === 0 && <div className="notice" style={{ marginTop: 12 }}><Icon name="info" size={18} /><div><b>{cpn.code}</b> needs an order of {inr(cpn.min)}. Add {inr(cpn.min - t.subtotal)} more. <button type="button" className="link-btn" onClick={() => setCoupon(null)}>Remove</button></div></div>}
              {couponList.length > 0 && <div className="form" style={{ gap: 10, marginTop: 14 }}>
                {couponList.map((c) => {
                  const on = coupon === c.code, short = t.subtotal < c.min
                  return (
                    <div className="cpn" key={c.code}>
                      <div><b>{c.code}</b><small className="muted" style={{ display: 'block' }}>{couponText(c)}</small>{short && <small style={{ color: '#9a5b00' }}>Add {inr(c.min - t.subtotal)} more to unlock</small>}</div>
                      {on ? <span className="badge"><Icon name="check" size={12} /> Applied</span> : <button type="button" className="btn ghost sm" onClick={() => applyCode(c.code)} disabled={short}>Apply</button>}
                    </div>
                  )
                })}
              </div>}
            </>,
            cpn && t.discount > 0 ? 'Continue' : 'Skip & continue')}

          {regulated.length > 0 && section(idx('confirm'), 'Regulated product confirmations',
            'All confirmations accepted',
            <>
              <div className="notice" style={{ marginBottom: 12 }}><Icon name="shield" size={20} /><div>Your order has crop-protection products: {regulated.map((l) => l.product.name).join(', ')}. Eligibility, licences and location rules are verified by our compliance team before dispatch; orders may be held or cancelled with a full refund if checks fail.</div></div>
              {complianceConfig.confirmations.map((c) => (
                <label key={c} style={{ display: 'flex', gap: 10, padding: '7px 0', cursor: 'pointer' }}>
                  <input type="checkbox" checked={acks.includes(c)} onChange={(e) => setAcks(e.target.checked ? [...acks, c] : acks.filter((x) => x !== c))} style={{ width: 20, height: 20, accentColor: 'var(--forest)', flex: 'none' }} /> {c}
                </label>
              ))}
              {err.acks && <div className="err" role="alert">{err.acks}</div>}
            </>,
            'Confirm & continue')}

          {section(idx('payment'), 'Payment method', PAYMENTS.find((x) => x[0] === pay)[1],
            <>
              <div className="form" style={{ gap: 10 }} role="radiogroup" aria-label="Payment method">
                {PAYMENTS.map(([k, label, sub]) => (
                  <div key={k}>
                    <label className={`opt ${pay === k ? 'on' : ''}`}>
                      <input type="radio" name="pay" checked={pay === k} onChange={() => { setPay(k); setErr({}) }} />
                      <div><b>{label}</b><small>{sub}</small></div>
                    </label>
                    {pay === k && k !== 'cod' && (
                      <div className="pay-detail">
                        {k === 'upi' && <Field label="UPI ID" error={err.upi}><input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" autoComplete="off" /></Field>}
                        {k === 'card' && <div className="form">
                          <Field label="Card number" error={err.cnum}><input value={card.num} onChange={(e) => setCard({ ...card, num: group4(e.target.value) })} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" /></Field>
                          <Field label="Name on card" error={err.cname}><input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} autoComplete="cc-name" /></Field>
                          <div className="two"><Field label="Expiry (MM/YY)" error={err.cexp}><input value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" /></Field><Field label="CVV" error={err.ccvv}><input type="password" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} inputMode="numeric" autoComplete="cc-csc" /></Field></div>
                        </div>}
                        {k === 'netbanking' && <Field label="Select your bank" error={err.bank}><select value={bank} onChange={(e) => setBank(e.target.value)}><option value="">Choose a bank…</option>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></Field>}
                        {k === 'wallet' && <Field label="Select a wallet" error={err.wallet}><select value={wallet} onChange={(e) => setWallet(e.target.value)}><option value="">Choose a wallet…</option>{WALLETS.map((w) => <option key={w}>{w}</option>)}</select></Field>}
                      </div>
                    )}
                    {pay === k && k === 'cod' && <div className="pay-detail"><p className="muted" style={{ margin: 0 }}>COD availability depends on pincode, order value and product eligibility, confirmed at dispatch. Please keep {inr(t.total)} ready.</p></div>}
                  </div>
                ))}
              </div>
              <p className="muted" style={{ fontSize: '.85rem' }}>Payments go through a gateway (Razorpay / Cashfree ready). This demo does not charge anything and never stores card details.</p>
            </>,
            pay === 'cod' ? 'Place order' : `Pay ${inr(t.total)}`)}
        </div>

        <Summary t={t} coupon={t.discount > 0 ? coupon : null}>
          <div className="row muted" style={{ marginTop: 6 }}><span>Deliver to</span><span style={{ textAlign: 'right' }}>{hasAddr ? `${addr.district} ${addr.pincode}` : '—'}</span></div>
          <div className="row muted"><span>Est. delivery</span><span>{etaDays ? dateIn(etaDays) : '—'}</span></div>
          <div className="row muted"><span>Payment</span><span>{PAYMENTS.find((x) => x[0] === pay)[1]}</span></div>
          <button className="btn lime block" style={{ marginTop: 18 }} disabled={busy}>{busy ? 'Please wait…' : last ? (pay === 'cod' ? 'Place order' : `Pay ${inr(t.total)}`) : `Continue to ${steps[cur + 1].label}`}</button>
          <p className="muted" style={{ fontSize: '.78rem', textAlign: 'center', margin: '12px 0 0' }}><Icon name="shield" size={13} /> Secure checkout</p>
        </Summary>
      </form>

      {editAddr && <AddressModal user={user} fallbackPin={pincode} onClose={() => setEditAddr(false)} onSaved={() => { setEditAddr(false); setErr((e) => ({ ...e, address: undefined })) }} />}
    </div>
  )
}
