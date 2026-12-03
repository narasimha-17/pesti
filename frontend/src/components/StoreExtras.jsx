// Storefront pieces: bulk enquiry, rental availability + booking, reviews and complaints.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Field, Modal, Stars } from './ui'
import Icon from './Icon'
import CallOption from './CallOption'
import { useRentalContact } from '../pages/Rentals'

export function BulkEnquiryModal({ store, products, initial, onClose }) {
  const { user, toast, pincode } = useApp()
  const qc = useQueryClient()
  const row = (slug = '') => ({ slug, pack: products.find((p) => p.slug === slug)?.variants[0].pack || '', qty: '' })
  const [rows, setRows] = useState([row(initial || products[0]?.slug)])
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '', location: [user?.address?.line1, user?.address?.district].filter(Boolean).join(', '), pincode: user?.address?.pincode || pincode || '', note: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const setRow = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const mut = useMutation({
    mutationFn: () => call(`/stores/${store.slug}/enquiries`, { ...f, items: rows.map((r) => ({ slug: r.slug, pack: r.pack, qty: Number(r.qty) })) }),
    onSuccess: (e) => { qc.invalidateQueries({ queryKey: ['my-enquiries'] }); toast(`Enquiry ${e.number} sent to ${store.name}`); onClose() },
  })
  return (
    <Modal onClose={onClose} label="Request a bulk quotation">
      <h3>Request a bulk quotation</h3>
      <p className="muted sf-sub">{store.name} replies with a price. You can follow it under “My requests”.</p>
      <form className="sf-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
        {rows.map((r, i) => (
          <div className="sf-enq-row" key={i}>
            <label>Product
              <select required value={r.slug} onChange={(e) => setRow(i, row(e.target.value))}>
                {products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
            <label>Pack
              <select value={r.pack} onChange={(e) => setRow(i, { pack: e.target.value })}>
                {products.find((p) => p.slug === r.slug)?.variants.map((v) => <option key={v.id}>{v.pack}</option>)}
              </select>
            </label>
            <label>Quantity<input required type="number" min="1" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} /></label>
            <button type="button" className="btn ghost sm" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Remove item ${i + 1}`}><Icon name="trash" size={14} /></button>
          </div>
        ))}
        {rows.length < 10 && <button type="button" className="btn ghost sm sf-start" onClick={() => setRows([...rows, row(products[0]?.slug)])}><Icon name="plus" size={14} /> Add another product</button>}
        <div className="grid g-2">
          <Field label="Your name"><input required minLength={2} value={f.name} onChange={set('name')} /></Field>
          <Field label="Mobile number"><input required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number" value={f.phone} onChange={set('phone')} /></Field>
        </div>
        <div className="grid g-2">
          <Field label="Delivery location"><input required minLength={3} maxLength={200} placeholder="Village, mandal, district" value={f.location} onChange={set('location')} /></Field>
          <Field label="Pincode"><input required inputMode="numeric" maxLength={6} pattern="[0-9]{6}" title="6-digit pincode" value={f.pincode} onChange={set('pincode')} /></Field>
        </div>
        <Field label="Anything else? (optional)"><textarea rows={2} maxLength={600} value={f.note} onChange={set('note')} placeholder="When you need it, variety preference…" /></Field>
        {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
        <button className="btn" disabled={mut.isPending}>{mut.isPending ? 'Sending…' : 'Send enquiry'}</button>
      </form>
      <CallOption title="Prefer to talk it through?" phone={store.phone} who={store.name} />
    </Modal>
  )
}

const pad = (n) => String(n).padStart(2, '0')
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const todayIso = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()) }

// Month calendar of free units: first click picks the start day, second the end day.
function Availability({ item, from, to, onPick }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return [d.getFullYear(), d.getMonth()] })
  const [y, m] = cursor
  const key = `${y}-${pad(m + 1)}`
  const { data, isLoading, error } = useQuery({ queryKey: ['availability', item.id, key], queryFn: () => call(`/rentals/${item.id}/availability?month=${key}`) })
  const move = (by) => { const d = new Date(y, m + by, 1); setCursor([d.getFullYear(), d.getMonth()]) }
  const today = todayIso()
  const blanks = new Date(y, m, 1).getDay()
  const days = new Date(y, m + 1, 0).getDate()
  const atFirst = key <= today.slice(0, 7)
  return (
    <div className="sf-cal">
      <div className="sf-cal-head">
        <button type="button" onClick={() => move(-1)} disabled={atFirst} aria-label="Previous month"><Icon name="arrow" size={15} style={{ transform: 'scaleX(-1)' }} /></button>
        <b>{new Date(y, m).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => move(1)} aria-label="Next month"><Icon name="arrow" size={15} /></button>
      </div>
      {error ? <div className="err">{error.message}</div> : (
        <div className="sf-cal-grid" aria-busy={isLoading}>
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <small key={d}>{d}</small>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const day = iso(y, m, i + 1)
            const free = data ? data.units - (data.days[day] || 0) : null
            const off = day < today || free === null || free <= 0
            const inRange = from && day >= from && day <= (to || from)
            return (
              <button type="button" key={day} disabled={off} className={`${inRange ? 'on' : ''} ${free !== null && free <= 0 && day >= today ? 'full' : ''}`} onClick={() => onPick(day)}
                aria-label={`${day}: ${free > 0 ? `${free} free` : 'not available'}`} aria-pressed={!!inRange}>{i + 1}</button>
            )
          })}
        </div>
      )}
      <p className="muted sf-cal-key">Struck-through days are fully booked. Pick a start day, then an end day.</p>
    </div>
  )
}

export function RentalModal({ item, onClose }) {
  const { user, toast, pincode } = useApp()
  const qc = useQueryClient()
  const contact = useRentalContact(item)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '', pincode: user?.address?.pincode || pincode || '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const pick = (day) => {
    if (!from || to || day < from) { setFrom(day); setTo('') } else setTo(day)
  }
  const end = to || from
  const days = from ? Math.round((new Date(end) - new Date(from)) / 864e5) + 1 : 0
  const mut = useMutation({
    mutationFn: () => call('/rental-bookings', { item: item.id, start_date: from, end_date: end, ...f }),
    onSuccess: (b) => { qc.invalidateQueries({ queryKey: ['my-rentals'] }); qc.invalidateQueries({ queryKey: ['availability', item.id] }); toast(`Booking request ${b.number} sent`); onClose() },
  })
  return (
    <Modal onClose={onClose} label={`Book ${item.name}`}>
      <h3>Book {item.name}</h3>
      <p className="muted sf-sub">{inr(item.rate)} per day · refundable deposit {inr(item.deposit)}</p>
      <form className="sf-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
        <Availability item={item} from={from} to={to} onPick={pick} />
        <div className="notice info"><Icon name="info" size={18} />{from ? `${from}${end !== from ? ` to ${end}` : ''} · ${days} day${days > 1 ? 's' : ''} · ${inr(item.rate * days)} rent + ${inr(item.deposit)} deposit` : 'Choose your rental days above.'}</div>
        <div className="grid g-2">
          <Field label="Your name"><input required minLength={2} value={f.name} onChange={set('name')} /></Field>
          <Field label="Mobile number"><input required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number" value={f.phone} onChange={set('phone')} /></Field>
        </div>
        <Field label="Delivery pincode"><input required inputMode="numeric" maxLength={6} pattern="[0-9]{6}" title="6-digit pincode" value={f.pincode} onChange={set('pincode')} /></Field>
        {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
        <button className="btn" disabled={!from || mut.isPending}>{mut.isPending ? 'Sending…' : 'Request booking'}</button>
      </form>
      <CallOption {...contact} />
    </Modal>
  )
}

export function ComplaintModal({ store, onClose }) {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [f, setF] = useState({ subject: '', message: '' })
  const mut = useMutation({
    mutationFn: () => call(`/stores/${store.slug}/complaints`, f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-complaints'] }); toast('Your complaint has been sent to our team'); onClose() },
  })
  return (
    <Modal onClose={onClose} label="Report a problem">
      <h3>Report a problem with {store.name}</h3>
      <p className="muted sf-sub">This goes to the marketplace admin, not to the supplier.</p>
      <form className="sf-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
        <Field label="Subject"><input required minLength={3} maxLength={120} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
        <Field label="What happened?"><textarea required rows={4} minLength={10} maxLength={1000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
        {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
        <button className="btn" disabled={mut.isPending}>{mut.isPending ? 'Sending…' : 'Send complaint'}</button>
      </form>
    </Modal>
  )
}

export function ReviewCard({ r }) {
  return (
    <article className="sf-review">
      <header><span className="sf-av">{r.name[0]}</span><div><b>{r.name}</b><Stars v={r.rating} /></div><small>{r.date}</small></header>
      {r.product_name && <p className="sf-review-on">On {r.product_name}</p>}
      {r.comment && <p>{r.comment}</p>}
      <footer><Icon name="check" size={13} /> Verified purchase</footer>
    </article>
  )
}

function ReviewForm({ slug, reviewable, onDone }) {
  const { toast } = useApp()
  const [f, setF] = useState({ rating: 5, product: '', comment: '' })
  const mut = useMutation({ mutationFn: () => call(`/stores/${slug}/reviews`, f), onSuccess: () => { toast('Thanks for your review'); onDone() } })
  return (
    <form className="sf-form sf-review-form" onSubmit={(e) => { e.preventDefault(); mut.mutate() }}>
      <div className="grid g-2">
        <Field label="Review of">
          <select value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })}>
            <option value="">This store</option>
            {reviewable.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Rating">
          <select value={f.rating} onChange={(e) => setF({ ...f, rating: Number(e.target.value) })}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Your experience (optional)"><textarea rows={3} maxLength={800} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} /></Field>
      {mut.isError && <div className="err" role="alert">{mut.error.message}</div>}
      <button className="btn sm sf-start" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Post review'}</button>
    </form>
  )
}

export function StoreReviews({ slug }) {
  const { user } = useApp()
  const qc = useQueryClient()
  const [all, setAll] = useState(false)
  const { data, isLoading, error } = useQuery({ queryKey: ['store-reviews', slug, user?.id], queryFn: () => call(`/stores/${slug}/reviews`) })
  if (isLoading) return <div className="skeleton" style={{ minHeight: 140 }} />
  if (error) return <p className="err">{error.message}</p>
  const done = () => { qc.invalidateQueries({ queryKey: ['store-reviews', slug] }); qc.invalidateQueries({ queryKey: ['store', slug] }) }
  return (
    <section className="sf-card" id="reviews">
      <h2>Ratings and reviews</h2>
      {data.count ? (
        <div className="sf-rsum">
          <div><b>{data.average}</b><Stars v={data.average} /><small>{data.count} review{data.count > 1 ? 's' : ''}</small></div>
          <ul>{data.breakdown.map((n, i) => <li key={i}><span>{5 - i}★</span><i><u style={{ width: `${(n / data.count) * 100}%` }} /></i><em>{n}</em></li>)}</ul>
        </div>
      ) : <p className="muted">No reviews yet. Only buyers with a delivered order or a completed rental can review.</p>}
      {data.can_review && <ReviewForm slug={slug} reviewable={data.reviewable} onDone={done} />}
      <div className="sf-reviews">{(all ? data.items : data.items.slice(0, 4)).map((r) => <ReviewCard key={r.id} r={r} />)}</div>
      {!all && data.items.length > 4 && <button className="btn ghost sm" onClick={() => setAll(true)}>Show all {data.items.length} reviews</button>}
    </section>
  )
}
