// Supplier panel sections beyond the catalogue: orders, bulk enquiries, rentals, reviews and documents.
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Field, Modal } from '../components/ui'
import { ReviewCard } from '../components/StoreExtras'
import Icon from '../components/Icon'
import { ImageField } from './Admin'
import './store.css'

const ORDER_ACTION = { accepted: 'Accept', rejected: 'Reject', shipped: 'Mark shipped', delivered: 'Mark delivered' }
const BOOKING_ACTION = { confirmed: 'Confirm', cancelled: 'Cancel', active: 'Handed over', returned: 'Returned' }
export const DOCUMENT_KINDS = { horticulture_accreditation: 'Government nursery accreditation', dealer_licence: 'Dealer licence', pesticide_licence: 'Pesticide licence', fertiliser_licence: 'Fertiliser licence', seed_licence: 'Seed licence', nursery_registration: 'Nursery registration', gst: 'GST certificate', id_proof: 'Identity proof', other: 'Other' }
const BAD = ['rejected', 'cancelled', 'declined']
export const badge = (s) => <span className={`badge ${BAD.includes(s) ? 'red' : ['new', 'open', 'pending', 'requested'].includes(s) ? 'warn' : ''}`}>{s}</span>

function useAction(done) {
  const { toast } = useApp()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body, method = 'PATCH' }) => call(path, body, method),
    onSuccess: () => { qc.invalidateQueries(); if (done) toast(done) },
    onError: (e) => toast(e.message),
  })
}

const Head = ({ title, children, action }) => <div className="admin-head"><div><h2>{title}</h2><p className="muted">{children}</p></div>{action}</div>
const EmptyRow = ({ span, children }) => <tr><td colSpan={span} className="muted">{children}</td></tr>
const useList = (key, path) => useQuery({ queryKey: [key], queryFn: () => call(path), refetchInterval: 30000 })

export function Orders() {
  const { user } = useApp()
  const { data = [], error } = useList(`sup-orders-${user.id}`, '/supplier/orders')
  const act = useAction('Order updated')
  const go = (o, status) => {
    let note = ''
    if (status === 'rejected') {
      note = prompt('Why can’t you fulfil this order? The customer will see this.') || ''
      if (!note.trim()) return
    }
    act.mutate({ path: `/supplier/orders/${o.id}`, body: { status, note } })
  }
  return (<>
    <Head title="Orders">Accepting an order takes the items out of your stock.</Head>
    {error && <div className="err">{error.message}</div>}
    <div className="card pad table-wrap">
      <table><thead><tr><th>Order</th><th>Items</th><th>Deliver to</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {data.map((o) => (
          <tr key={o.id}>
            <td><b>{o.number}</b><div className="muted">{o.date} · {o.payment || '—'}</div></td>
            <td>{o.items.map((i) => <div key={i.variantId}>{i.name} <span className="muted">({i.pack}) × {i.qty}</span></div>)}</td>
            <td>{o.customer}<div className="muted">{o.phone}<br />{o.address}</div></td>
            <td>{inr(o.subtotal)}{o.commission > 0 && <div className="muted">Commission {inr(o.commission)}</div>}</td>
            <td>{badge(o.status)}{o.note && <div className="muted">{o.note}</div>}</td>
            <td className="sup-actions">{o.next.map((s) => <button key={s} className="btn ghost sm" disabled={act.isPending} onClick={() => go(o, s)}>{ORDER_ACTION[s]}</button>)}</td>
          </tr>
        ))}
        {!data.length && <EmptyRow span={6}>No orders yet. They appear here when a customer buys your products.</EmptyRow>}
      </tbody></table>
    </div>
  </>)
}

function QuoteForm({ enquiry, onClose }) {
  const [f, setF] = useState({ amount: enquiry.quote_amount || '', note: enquiry.quote_note || '', valid_until: enquiry.valid_until || '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const act = useAction('Quotation sent')
  return (
    <Modal onClose={onClose} label="Send quotation">
      <h3>Quote for {enquiry.number}</h3>
      <form className="sup-form" onSubmit={(e) => { e.preventDefault(); act.mutate({ path: `/supplier/enquiries/${enquiry.number}`, body: { action: 'quote', amount: Number(f.amount), note: f.note, valid_until: f.valid_until || null } }, { onSuccess: onClose }) }}>
        <ul>{enquiry.items.map((i, n) => <li key={n}>{i.name} ({i.pack}) × {i.qty}</li>)}</ul>
        <div className="grid g-2">
          <Field label="Total price ₹"><input required type="number" min="1" value={f.amount} onChange={set('amount')} /></Field>
          <Field label="Valid until (optional)"><input type="date" min={new Date().toISOString().slice(0, 10)} value={f.valid_until} onChange={set('valid_until')} /></Field>
        </div>
        <Field label="Note to the customer"><textarea rows={3} maxLength={600} value={f.note} onChange={set('note')} placeholder="Delivery charges, timing, payment terms…" /></Field>
        <button className="btn" disabled={act.isPending}>Send quotation</button>
      </form>
    </Modal>
  )
}

export function Enquiries() {
  const { user } = useApp()
  const { data = [], error } = useList(`sup-enquiries-${user.id}`, '/supplier/enquiries')
  const [quoting, setQuoting] = useState(null)
  const act = useAction('Enquiry declined')
  return (<>
    <Head title="Bulk enquiries">Customers asking for a price on larger quantities.</Head>
    {error && <div className="err">{error.message}</div>}
    <div className="card pad table-wrap">
      <table><thead><tr><th>Enquiry</th><th>Items</th><th>Customer</th><th>Quote</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {data.map((e) => (
          <tr key={e.number}>
            <td><b>{e.number}</b><div className="muted">{e.date}</div></td>
            <td>{e.items.map((i, n) => <div key={n}>{i.name} <span className="muted">({i.pack}) × {i.qty}</span></div>)}{e.note && <div className="muted">“{e.note}”</div>}</td>
            <td>{e.name}<div className="muted">{e.phone}<br />{e.location} {e.pincode}</div></td>
            <td>{e.quote_amount ? inr(e.quote_amount) : '—'}</td>
            <td>{badge(e.status)}</td>
            <td className="sup-actions">{['open', 'quoted'].includes(e.status) && <>
              <button className="btn ghost sm" onClick={() => setQuoting(e)}>{e.status === 'open' ? 'Send quote' : 'Revise'}</button>
              <button className="btn ghost sm" disabled={act.isPending} onClick={() => { if (confirm(`Decline ${e.number}?`)) act.mutate({ path: `/supplier/enquiries/${e.number}`, body: { action: 'decline' } }) }}>Decline</button>
            </>}</td>
          </tr>
        ))}
        {!data.length && <EmptyRow span={6}>No enquiries yet.</EmptyRow>}
      </tbody></table>
    </div>
    {quoting && <QuoteForm enquiry={quoting} onClose={() => setQuoting(null)} />}
  </>)
}

const blankRental = { name: '', icon: 'tractor', rate: '', deposit: '', units: 1, description: '', details: '', image: '', active: true }

function RentalForm({ rental, onClose }) {
  const [f, setF] = useState(() => (rental ? { name: rental.name, icon: rental.icon, rate: rental.rate, deposit: rental.deposit, units: rental.units, description: rental.desc, details: rental.details, image: rental.images?.[0] || '', active: rental.active } : blankRental))
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const act = useAction(rental ? 'Listing saved' : 'Equipment listed')
  const submit = (e) => {
    e.preventDefault()
    const { image, ...rest } = f
    const body = { ...rest, rate: Number(f.rate), deposit: Number(f.deposit || 0), units: Number(f.units), images: image ? [image] : [], specs: rental?.specs || [] }
    act.mutate({ path: rental ? `/supplier/rentals/${rental.id}` : '/supplier/rentals', body, method: rental ? 'PUT' : 'POST' }, { onSuccess: onClose })
  }
  return (
    <Modal onClose={onClose} label={rental ? 'Edit equipment' : 'Add equipment'}>
      <h3>{rental ? 'Edit equipment' : 'Add equipment for rent'}</h3>
      <form className="sup-form" onSubmit={submit}>
        <div className="grid g-2">
          <Field label="Name"><input required minLength={2} maxLength={120} value={f.name} onChange={set('name')} placeholder="e.g. Tractor (45 HP)" /></Field>
          <Field label="Kind"><select value={f.icon} onChange={set('icon')}><option value="tractor">Tractor or machine</option><option value="spray">Sprayer</option></select></Field>
        </div>
        <div className="grid g-3">
          <Field label="Rent per day ₹"><input required type="number" min="1" value={f.rate} onChange={set('rate')} /></Field>
          <Field label="Deposit ₹"><input type="number" min="0" value={f.deposit} onChange={set('deposit')} /></Field>
          <Field label="Units you own"><input required type="number" min="1" value={f.units} onChange={set('units')} /></Field>
        </div>
        <Field label="Short description"><input maxLength={400} value={f.description} onChange={set('description')} /></Field>
        <Field label="Details and terms"><textarea rows={3} maxLength={3000} value={f.details} onChange={set('details')} /></Field>
        <ImageField label="Photo (optional)" value={f.image} onChange={(v) => setF((x) => ({ ...x, image: v }))} />
        <label className="sup-check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Available for booking</label>
        <button className="btn" disabled={act.isPending}>{act.isPending ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  )
}

export function Rentals({ store }) {
  const { user } = useApp()
  const { data: rentals = [] } = useList(`sup-rentals-${user.id}`, '/supplier/rentals')
  const { data: bookings = [] } = useList(`sup-bookings-${user.id}`, '/supplier/rental-bookings')
  const [editing, setEditing] = useState(null)
  const act = useAction('Updated')
  return (<>
    <Head title="Rentals" action={store.type === 'equipment' && <button className="btn sm" disabled={!store.active} onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Add equipment</button>}>
      {store.type === 'equipment' ? 'Equipment you rent out by the day, and the booking requests for it.' : 'Rentals are available to equipment providers. You can change your store type in Store profile.'}
    </Head>
    <div className="card pad table-wrap">
      <h3>Booking requests</h3>
      <table><thead><tr><th>Booking</th><th>Equipment</th><th>Dates</th><th>Customer</th><th>Rent</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {bookings.map((b) => (
          <tr key={b.number}>
            <td><b>{b.number}</b></td><td>{b.item}</td><td>{b.start_date} to {b.end_date}<div className="muted">{b.days} day{b.days > 1 ? 's' : ''}</div></td>
            <td>{b.name}<div className="muted">{b.phone} · {b.pincode}</div></td><td>{inr(b.rent)}</td><td>{badge(b.status)}</td>
            <td className="sup-actions">{b.next.map((s) => <button key={s} className="btn ghost sm" disabled={act.isPending} onClick={() => act.mutate({ path: `/supplier/rental-bookings/${b.number}`, body: { status: s } })}>{BOOKING_ACTION[s]}</button>)}</td>
          </tr>
        ))}
        {!bookings.length && <EmptyRow span={7}>No booking requests yet.</EmptyRow>}
      </tbody></table>
    </div>
    <div className="card pad table-wrap sup-gap">
      <h3>My equipment</h3>
      <table><thead><tr><th>Name</th><th>Rent / day</th><th>Deposit</th><th>Units</th><th>Listing</th><th /></tr></thead><tbody>
        {rentals.map((r) => (
          <tr key={r.id}>
            <td><b>{r.name}</b></td><td>{inr(r.rate)}</td><td>{inr(r.deposit)}</td><td>{r.units}</td><td>{badge(r.active ? 'active' : 'off')}</td>
            <td className="sup-actions">
              <button className="btn ghost sm" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}><Icon name="edit" size={14} /></button>
              <button className="btn ghost sm" onClick={() => { if (confirm(`Delete ${r.name}?`)) act.mutate({ path: `/supplier/rentals/${r.id}`, method: 'DELETE' }) }} aria-label={`Delete ${r.name}`}><Icon name="trash" size={14} /></button>
            </td>
          </tr>
        ))}
        {!rentals.length && <EmptyRow span={6}>No equipment listed.</EmptyRow>}
      </tbody></table>
    </div>
    {editing && <RentalForm rental={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
  </>)
}

export function Reviews() {
  const { user } = useApp()
  const { data = [], isLoading } = useList(`sup-reviews-${user.id}`, '/supplier/reviews')
  return (<>
    <Head title="Reviews">Ratings left by customers who received an order or finished a rental.</Head>
    {!isLoading && !data.length && <div className="card pad muted">No reviews yet.</div>}
    <div className="sf sf-reviews">{data.map((r) => <ReviewCard key={r.id} r={r} />)}</div>
  </>)
}

export function Documents() {
  const { user, toast } = useApp()
  const { data = [] } = useList(`sup-docs-${user.id}`, '/supplier/documents')
  const [f, setF] = useState({ kind: 'dealer_licence', number: '', file: '' })
  const act = useAction()
  const pick = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) { toast('The file must be under 2 MB'); e.target.value = ''; return }
    const reader = new FileReader()
    reader.onload = () => setF((x) => ({ ...x, file: reader.result }))
    reader.readAsDataURL(file)
  }
  const submit = (e) => {
    e.preventDefault()
    const form = e.target
    act.mutate({ path: '/supplier/documents', body: f, method: 'POST' }, { onSuccess: () => { toast('Document uploaded'); setF({ kind: f.kind, number: '', file: '' }); form.reset() } })
  }
  return (<>
    <Head title="Documents">Upload licences and registrations. An admin checks them before marking your store verified.</Head>
    <form className="card pad sup-form sup-narrow" onSubmit={submit}>
      <div className="grid g-2">
        <Field label="Document"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(DOCUMENT_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Number (optional)"><input maxLength={60} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
      </div>
      <Field label="File (PDF or photo, up to 2 MB)"><input required type="file" accept="application/pdf,image/png,image/jpeg,image/webp" onChange={pick} /></Field>
      <button className="btn sm" disabled={!f.file || act.isPending}>Upload</button>
    </form>
    <div className="card pad table-wrap sup-gap">
      <table><thead><tr><th>Document</th><th>Number</th><th>Uploaded</th><th>Status</th><th /></tr></thead><tbody>
        {data.map((d) => (
          <tr key={d.id}>
            <td><a href={d.file} download={`${d.kind}-${d.id}`}><b>{DOCUMENT_KINDS[d.kind] || d.kind}</b></a></td><td>{d.number || '—'}</td><td>{d.date}</td>
            <td>{badge(d.status)}{d.note && <div className="muted">{d.note}</div>}</td>
            <td><button className="btn ghost sm" onClick={() => { if (confirm('Remove this document?')) act.mutate({ path: `/supplier/documents/${d.id}`, method: 'DELETE' }) }} aria-label="Remove document"><Icon name="trash" size={14} /></button></td>
          </tr>
        ))}
        {!data.length && <EmptyRow span={5}>Nothing uploaded yet.</EmptyRow>}
      </tbody></table>
    </div>
  </>)
}
