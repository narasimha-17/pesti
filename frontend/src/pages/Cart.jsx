import { useState } from 'react'
import { productHref } from '../data/nursery'
import { Link, useNavigate } from 'react-router-dom'
import { couponText, useApp } from '../lib/store'
import { inr } from '../lib/api'
import { Empty } from '../components/ui'
import Icon, { ProductArt } from '../components/Icon'

// `t` optionally overrides the cart totals (the Buy-now checkout prices a single item).
// Used by the checkout page.
export function Summary({ children, t, coupon: couponCode }) {
  const app = useApp()
  const { subtotal, discount, shipping, tax, total, saved } = t || app
  const coupon = t ? couponCode : app.coupon
  return (
    <aside className="summary">
      <h3>Order summary</h3>
      <div className="row"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
      {discount > 0 && <div className="row" style={{ color: 'var(--lime)' }}><span>Coupon ({coupon})</span><span>−{inr(discount)}</span></div>}
      <div className="row"><span>Shipping</span><span>{shipping ? inr(shipping) : 'FREE'}</span></div>
      <div className="row muted"><span>Incl. GST (18%)</span><span>{inr(tax)}</span></div>
      <div className="row total"><span>Total</span><span>{inr(total)}</span></div>
      {saved > 0 && <div className="row" style={{ color: 'var(--lime)', fontSize: '.85rem' }}><span>You save</span><span>{inr(saved)}</span></div>}
      {children}
    </aside>
  )
}

const pad2 = (n) => String(n).padStart(2, '0')
const FREE_SHIP = 999

export default function Cart() {
  const { cart, selCart, setQty, toggleSel, setAllSel, changeVariant, clearCart, coupon, setCoupon, couponList, findCoupon, subtotal, discount, shipping, tax, total, saved, wish, toggleWish, toast } = useApp()
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [cErr, setCErr] = useState('')
  const [confirmAll, setConfirmAll] = useState(false)
  const picked = selCart.reduce((s, l) => s + l.qty, 0)
  const allOn = cart.length > 0 && selCart.length === cart.length

  const apply = (raw) => {
    const c = String(raw).trim().toUpperCase(), cp = findCoupon(c)
    if (!cp) return setCErr('This coupon code is not valid')
    if (subtotal < cp.min) return setCErr(`Add items worth ${inr(cp.min - subtotal)} more to use ${c}`)
    setCoupon(c); setCode(''); setCErr(''); toast(`Coupon ${c} applied`)
  }

  if (!cart.length) return <div className="container"><Empty icon="cart" title="Your cart is empty"><Link className="btn" style={{ marginTop: 16 }} to="/products">Start shopping</Link></Empty></div>

  const toFree = Math.max(0, FREE_SHIP - subtotal)
  return (
    <div className="ct">
      <div className="container">
        <div className="crumbs" style={{ paddingBottom: 0 }}><Link to="/shop">Home</Link><Icon name="arrow" size={12} /><span>Cart</span></div>
      </div>
      <div className="container ct-grid">
        <section className="ct-list" aria-label="Cart items">
          <header className="ct-head">
            <button className={`ct-check ${allOn ? 'on' : ''}`} onClick={() => setAllSel(!allOn)} aria-label={allOn ? 'Deselect all items' : 'Select all items'} aria-pressed={allOn}>{allOn && <Icon name="check" size={13} />}</button>
            <h1>Cart <sup>{pad2(cart.length)}</sup></h1>
            {confirmAll
              ? <span className="ct-confirm">Remove all items? <button className="link-btn" onClick={() => { clearCart(); setCoupon(null) }}>Yes, delete</button> <button className="link-btn muted" onClick={() => setConfirmAll(false)}>Cancel</button></span>
              : <button className="ct-del" onClick={() => setConfirmAll(true)}><Icon name="trash" size={15} /> Delete all</button>}
          </header>

          {cart.map((l) => {
            const on = l.selected !== false
            const variants = l.product.variants
            const wished = wish.includes(l.product.id)
            return (
              <article className={`ct-item ${on ? '' : 'off'}`} key={l.variant.id}>
                <button className={`ct-check ${on ? 'on' : ''}`} onClick={() => toggleSel(l.variant.id)} aria-label={`${on ? 'Deselect' : 'Select'} ${l.product.name}`} aria-pressed={on}>{on && <Icon name="check" size={13} />}</button>
                <Link to={productHref(l.product)} className="ct-img"><ProductArt p={l.product} /></Link>
                <div className="ct-main">
                  <span className="ct-tag">{l.product.category.replace(/-/g, ' ')}</span>
                  <div className="ct-top">
                    <Link to={productHref(l.product)} className="ct-name">{l.product.name}</Link>
                    <span className="ct-price">{inr(l.variant.price * l.qty)}</span>
                  </div>
                  <div className="muted ct-sub">{l.product.brand}{l.qty > 1 && <> · {inr(l.variant.price)} each</>}{l.variant.mrp > l.variant.price && <> · <s>{inr(l.variant.mrp)}</s></>}</div>
                  <div className="ct-ctrl">
                    <label className="ct-opt">Pack:{' '}
                      {variants?.length > 1
                        ? <select value={l.variant.id} onChange={(e) => changeVariant(l.variant.id, variants.find((v) => v.id === Number(e.target.value)))} aria-label={`Pack size for ${l.product.name}`}>{variants.map((v) => <option key={v.id} value={v.id} disabled={!v.stock}>{v.pack} · {inr(v.price)}{v.stock ? '' : ' (out of stock)'}</option>)}</select>
                        : <b>{l.variant.pack}</b>}
                    </label>
                    <span className="ct-spacer" />
                    <button className="ct-ico" onClick={() => setQty(l.variant.id, 0)} aria-label={`Remove ${l.product.name}`}><Icon name="trash" size={17} /></button>
                    <button className={`ct-ico ${wished ? 'on' : ''}`} onClick={() => toggleWish(l.product.id)} aria-pressed={wished} aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}><Icon name="heart" size={17} fill={wished} /></button>
                    <div className="qty"><button onClick={() => setQty(l.variant.id, l.qty - 1)} aria-label="Decrease quantity"><Icon name="minus" size={15} /></button><span>{pad2(l.qty)}</span><button onClick={() => setQty(l.variant.id, l.qty + 1)} disabled={l.qty >= l.variant.stock} aria-label="Increase quantity"><Icon name="plus" size={15} /></button></div>
                  </div>
                  {l.variant.stock <= 10 && l.variant.stock > 0 && <div className="ct-warn">Only {l.variant.stock} left</div>}
                </div>
              </article>
            )
          })}
          <Link to="/products" className="link-arrow" style={{ marginTop: 18, display: 'inline-flex' }}>Continue shopping <Icon name="arrow" size={16} /></Link>
        </section>

        <aside className="ct-sum" aria-label="Order summary">
          <h2>Summary</h2>
          <div className="ct-box">
            <div className="ct-row"><span>Total items</span><b>{pad2(picked)} Item{picked === 1 ? '' : 's'}</b></div>
            <div className="ct-row"><span>Sub total</span><b>{inr(subtotal)}</b></div>
            <div className="ct-row"><span>Est. delivery</span><b>{subtotal === 0 ? '—' : shipping ? inr(shipping) : 'FREE'}</b></div>
            <hr />
            <div className="ct-row"><span>Taxes <small>(GST, included)</small></span><b className="muted">{inr(tax)}</b></div>
            <div className="ct-row"><span>Discount{discount > 0 && coupon ? <small> ({coupon})</small> : null}</span><b className={discount > 0 ? 'ct-green' : ''}>{discount > 0 ? `−${inr(discount)}` : inr(0)}</b></div>
            <hr />
            <div className="ct-row ct-total"><span>Final payment</span><b>{inr(total)}</b></div>
            {saved > 0 && <div className="ct-save">You save {inr(saved)} on this order</div>}
          </div>

          {subtotal > 0 && (toFree > 0
            ? <div className="ct-ship"><span>Add <b>{inr(toFree)}</b> more for free delivery</span><i><u style={{ width: `${Math.min(100, (subtotal / FREE_SHIP) * 100)}%` }} /></i></div>
            : <div className="ct-ship ok"><Icon name="check" size={14} /> You get free delivery</div>)}

          <form className="ct-promo" onSubmit={(e) => { e.preventDefault(); apply(code) }}>
            <input placeholder="Enter promo code" value={code} onChange={(e) => { setCode(e.target.value); setCErr('') }} aria-label="Promo code" />
            <button disabled={!code.trim()}>Apply</button>
          </form>
          {cErr && <div className="err" role="alert">{cErr}</div>}
          {coupon && <div className="ct-applied"><Icon name="check" size={14} /> {coupon} applied <button className="link-btn" onClick={() => setCoupon(null)}>Remove</button></div>}
          {!coupon && couponList.length > 0 && <div className="ct-offers"><small className="muted">Try:</small>{couponList.map((c) => <button key={c.code} onClick={() => apply(c.code)} title={couponText(c)}>{c.code}</button>)}</div>}

          <button className="ct-go" disabled={!selCart.length} onClick={() => nav('/checkout')}>Checkout{selCart.length ? ` · ${inr(total)}` : ''}</button>
          {!selCart.length && <div className="muted" style={{ textAlign: 'center', fontSize: '.82rem', marginTop: 8 }}>Select at least one item to check out</div>}
          <Link to="/products" className="ct-alt">Continue shopping</Link>
        </aside>
      </div>
    </div>
  )
}
