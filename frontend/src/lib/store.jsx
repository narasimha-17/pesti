import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { translate } from './i18n'
import { initGoogleTranslate, setGoogleLang } from './gtranslate'
import { coupons as mockCoupons } from '../data/mock'
import { call } from './api'
import Icon from '../components/Icon'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

function usePersisted(key, initial) {
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : initial } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }, [key, v])
  return [v, setV]
}

// Coupons arrive from the API as {code, kind, value, min_order, expires_at}; normalise to {code, percent|flat, min, max?}.
const fromApi = (c) => ({ code: c.code, ...(c.kind === 'percent' ? { percent: c.value } : { flat: c.value }), min: c.min_order || 0 })
const fromMock = Object.entries(mockCoupons).map(([code, c]) => ({ code, ...c }))
export const couponText = (c) => `${c.percent ? `${c.percent}% off${c.max ? ` up to ₹${c.max}` : ''}` : `₹${c.flat} off`}${c.min ? ` on orders of ₹${c.min}+` : ''}`

export const EXPRESS_FEE = 99
// Single source of truth for order maths (prices are GST-inclusive).
export function calcTotals(items, cpn, express = false) {
  const subtotal = items.reduce((s, l) => s + l.variant.price * l.qty, 0)
  const mrpTotal = items.reduce((s, l) => s + (l.variant.mrp || l.variant.price) * l.qty, 0)
  const discount = cpn && subtotal >= cpn.min ? Math.min(cpn.percent ? (subtotal * cpn.percent) / 100 : cpn.flat, cpn.max ?? Infinity) : 0
  const standard = subtotal === 0 || subtotal >= 999 ? 0 : 60
  const shipping = express && subtotal > 0 ? EXPRESS_FEE : standard
  const tax = Math.round(((subtotal - discount) * 0.18) / 1.18)
  return { subtotal, discount: Math.round(discount), shipping, tax, total: Math.round(subtotal - discount + shipping), saved: Math.round(mrpTotal - subtotal + discount), count: items.reduce((s, l) => s + l.qty, 0) }
}

const slim = (product) => ({ id: product.id, slug: product.slug, name: product.name, brand: product.brand, category: product.category, formulation: product.formulation, regulated: product.regulated, image: product.image, variants: product.variants })

export function AppProvider({ children }) {
  const [user, setUser] = usePersisted('agm_user', null)
  const [cart, setCart] = usePersisted('agm_cart', []) // [{variantId, product, variant, qty}]
  const [wish, setWish] = usePersisted('agm_wish', []) // product ids
  const [lang, setLang] = usePersisted('agm_lang', 'en')
  const [pincode, setPincode] = usePersisted('agm_pin', '')
  const [recent, setRecent] = usePersisted('agm_recent', [])
  const [coupon, setCoupon] = useState(null)
  const [couponList, setCouponList] = useState(fromMock) // replaced by the live list from the API when reachable
  const [buyNow, setBuyNow] = useState(null) // {product, variant, qty} for the "Buy now" checkout
  const [toasts, setToasts] = useState([])

  useEffect(() => { initGoogleTranslate() }, [])
  useEffect(() => { call('/catalog/coupons').then((r) => Array.isArray(r) && setCouponList(r.map(fromApi))).catch(() => {}) }, [])
  const changeLang = useCallback((code) => { setLang(code); setGoogleLang(code) }, [setLang])

  const toast = useCallback((msg) => {
    const id = Math.random()
    setToasts((t) => [...t, { id, msg }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2500)
  }, [])

  const addToCart = (product, variant, qty = 1) => {
    if (!user) return toast('Please log in to add items to your cart')
    setCart((c) => {
      const i = c.findIndex((l) => l.variant.id === variant.id)
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: Math.min(l.qty + qty, variant.stock) } : l))
      return [...c, { product: slim(product), variant, qty, selected: true }]
    })
    toast(`Added ${product.name} (${variant.pack}) to cart`)
  }
  const setQty = (vid, qty) => setCart((c) => (qty <= 0 ? c.filter((l) => l.variant.id !== vid) : c.map((l) => (l.variant.id === vid ? { ...l, qty: Math.min(qty, l.variant.stock) } : l))))
  const toggleSel = (vid) => setCart((c) => c.map((l) => (l.variant.id === vid ? { ...l, selected: l.selected === false } : l)))
  const setAllSel = (on) => setCart((c) => c.map((l) => ({ ...l, selected: on })))
  const removeSelected = () => setCart((c) => c.filter((l) => l.selected === false)) // after an order: keep only what wasn't bought
  // Switch a line to another pack size; merges into an existing line of that pack.
  const changeVariant = (vid, nv) => setCart((c) => {
    const line = c.find((l) => l.variant.id === vid)
    if (!line || nv.id === vid) return c
    const dup = c.find((l) => l.variant.id === nv.id)
    if (dup) return c.filter((l) => l !== line).map((l) => (l === dup ? { ...l, qty: Math.min(l.qty + line.qty, nv.stock) } : l))
    return c.map((l) => (l === line ? { ...l, variant: nv, qty: Math.max(1, Math.min(l.qty, nv.stock)) } : l))
  })
  const toggleWish = (id) => { setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])); }
  const startBuyNow = (product, variant, qty = 1) => setBuyNow({ product: slim(product), variant, qty: Math.min(Math.max(qty, 1), variant.stock) })
  const addRecent = (q) => q && setRecent((r) => [q, ...r.filter((x) => x !== q)].slice(0, 5))

  const selCart = cart.filter((l) => l.selected !== false)
  const findCoupon = (code) => couponList.find((c) => c.code === String(code).trim().toUpperCase())
  const { subtotal, discount, shipping, tax, total, saved } = calcTotals(selCart, coupon && findCoupon(coupon))

  const value = {
    user, login: setUser, logout: () => { localStorage.removeItem('agm_token'); localStorage.removeItem('agm_refresh'); setUser(null) }, cart, selCart, toggleSel, setAllSel, removeSelected, changeVariant, addToCart, setQty, clearCart: () => setCart([]),
    wish, toggleWish, lang, setLang: changeLang, t: (k) => translate(lang, k), pincode, setPincode, recent, addRecent,
    coupon, setCoupon, couponList, findCoupon, buyNow, setBuyNow, startBuyNow, discount, subtotal, shipping, tax, total, saved, toast, cartCount: cart.reduce((s, l) => s + l.qty, 0),
  }
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className="toast"><Icon name="check" size={18} />{t.msg}</div>)}</div>
    </Ctx.Provider>
  )
}
