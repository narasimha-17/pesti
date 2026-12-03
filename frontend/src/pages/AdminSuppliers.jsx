// Admin oversight of the marketplace: supplier approval and verification, regulated listings, supplier orders
// with commission, and complaints.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Field, Modal } from '../components/ui'
import AdminSchemes from './AdminSchemes'
import { SearchBar } from './Admin'
import { DOCUMENT_KINDS, badge } from './SupplierMore'
import './supplier.css'

const TABS = [['stores', 'Suppliers'], ['products', 'Product approvals'], ['orders', 'Supplier orders'], ['complaints', 'Complaints'], ['schemes', 'Government schemes']]
const TYPES = { shop: 'Agri shop', nursery: 'Nursery', equipment: 'Equipment' }

function useAct() {
  const { toast } = useApp()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body }) => call(path, body, 'PATCH'),
    onSuccess: () => { qc.invalidateQueries(); toast('Saved') },
    onError: (e) => toast(e.message),
  })
}
const useList = (key, path) => useQuery({ queryKey: [key], queryFn: () => call(path), refetchInterval: 30000 })
const ask = (question) => (prompt(question) || '').trim()

function Documents({ store, onClose }) {
  const { data = [], isLoading } = useList(`admin-docs-${store.slug}`, `/admin/suppliers/${store.slug}/documents`)
  const act = useAct()
  const check = (d, status) => {
    const note = status === 'rejected' ? ask('What is wrong with this document?') : ''
    if (status === 'rejected' && !note) return
    act.mutate({ path: `/admin/documents/${d.id}`, body: { status, note } })
  }
  return (
    <Modal onClose={onClose} label={`Documents of ${store.name}`}>
      <h3>Documents · {store.name}</h3>
      <div className="table-wrap" style={{ clear: 'both' }}>
        <table><thead><tr><th>Document</th><th>Number</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {data.map((d) => (
            <tr key={d.id}>
              <td><a href={d.file} download={`${store.slug}-${d.kind}-${d.id}`}><b>{DOCUMENT_KINDS[d.kind] || d.kind}</b></a><div className="muted">{d.date} · click to download</div></td>
              <td>{d.number || '—'}</td><td>{badge(d.status)}</td>
              <td className="sup-actions">
                <button className="btn ghost sm" disabled={d.status === 'verified'} onClick={() => check(d, 'verified')}>Verify</button>
                <button className="btn ghost sm" disabled={d.status === 'rejected'} onClick={() => check(d, 'rejected')}>Reject</button>
              </td>
            </tr>
          ))}
          {!data.length && <tr><td colSpan={4} className="muted">{isLoading ? 'Loading…' : 'This supplier has not uploaded any documents.'}</td></tr>}
        </tbody></table>
      </div>
    </Modal>
  )
}

// Mark an approved nursery as government accredited, after checking its accreditation document.
function Accreditation({ store, onClose }) {
  const [f, setF] = useState({ gov_authority: store.gov_authority, gov_ref: store.gov_ref, gov_valid_until: store.gov_valid_until })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const act = useAct()
  const send = (body) => act.mutate({ path: `/admin/suppliers/${store.slug}`, body }, { onSuccess: onClose })
  return (
    <Modal onClose={onClose} label={`Accreditation of ${store.name}`}>
      <h3>Accreditation · {store.name}</h3>
      <form className="sup-form" onSubmit={(e) => { e.preventDefault(); send(f) }}>
        <p className="muted">First verify the “Government nursery accreditation” document under Documents, and check the reference on the issuing authority’s list.</p>
        <Field label="Accrediting authority"><input required maxLength={120} value={f.gov_authority} onChange={set('gov_authority')} placeholder="e.g. National Horticulture Board" /></Field>
        <Field label="Reference number"><input required maxLength={80} value={f.gov_ref} onChange={set('gov_ref')} /></Field>
        <Field label="Valid until (optional)"><input type="date" value={f.gov_valid_until} onChange={set('gov_valid_until')} /></Field>
        <button className="btn" disabled={act.isPending}>Save accreditation</button>
        {store.gov_ref && <button type="button" className="btn ghost" disabled={act.isPending} onClick={() => send({ gov_ref: '', gov_authority: '', gov_valid_until: '' })}>Remove accreditation</button>}
      </form>
    </Modal>
  )
}

function Suppliers() {
  const { data = [] } = useList('admin-suppliers', '/admin/suppliers')
  const [q, setQ] = useState('')
  const [docs, setDocs] = useState(null)
  const [accredit, setAccredit] = useState(null)
  const act = useAct()
  const patch = (slug, body) => act.mutate({ path: `/admin/suppliers/${slug}`, body })
  const rows = data.filter((s) => [s.name, s.contact, s.store?.name, s.store?.district, s.store?.state, s.store?.status].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  rows.sort((a, b) => (b.store?.status === 'pending') - (a.store?.status === 'pending'))
  const reject = (s) => { const note = ask(`Why are you rejecting ${s.name}?`); if (note) patch(s.slug, { status: 'rejected', note }) }
  const commission = (s) => {
    const v = prompt(`Commission for ${s.name}, in percent (0 to 50). Applies to new orders.`, s.commission_pct)
    if (v !== null && v.trim() !== '' && !Number.isNaN(Number(v))) patch(s.slug, { commission_pct: Number(v) })
  }
  return (<>
    <SearchBar value={q} onChange={setQ} placeholder="Search by supplier, store, place or status…" />
    <div className="card pad table-wrap">
      <table><thead><tr><th>Store</th><th>Owner</th><th>Status</th><th>Documents</th><th>Listings</th><th>Delivered sales</th><th>Commission</th><th>Actions</th></tr></thead><tbody>
        {rows.map((row) => {
          const s = row.store
          const status = !s ? '' : row.role !== 'supplier' ? 'role removed' : !s.active ? 'suspended' : s.status
          return (
            <tr key={row.user_id}>
              <td>{s ? <><b>{s.name}</b><div className="muted">{TYPES[s.type]} · {s.district}, {s.state}</div>{s.verified && <span className="badge">Verified</span>} {s.featured && <span className="badge warn">Featured</span>} {s.gov_ref && <span className="badge">Accredited</span>}</> : <span className="muted">Not set up yet</span>}</td>
              <td>{row.name}<div className="muted">{row.contact}</div></td>
              <td>{s && <span className={`badge ${status === 'approved' ? '' : status === 'pending' ? 'warn' : 'red'}`}>{status}</span>}{row.complaints_open > 0 && <div className="muted">{row.complaints_open} open complaint{row.complaints_open > 1 ? 's' : ''}</div>}</td>
              <td>{s && <button className="btn ghost sm" onClick={() => setDocs(s)}>{row.documents} file{row.documents === 1 ? '' : 's'}{row.documents_pending ? ` · ${row.documents_pending} new` : ''}</button>}</td>
              <td>{row.products}</td>
              <td>{inr(row.sales)}</td>
              <td>{s && <button className="btn ghost sm" onClick={() => commission(s)}>{s.commission_pct}% · {inr(row.commission)}</button>}</td>
              <td className="sup-actions sup-wrap">{s && <>
                {s.status !== 'approved' && <button className="btn sm" onClick={() => patch(s.slug, { status: 'approved' })}>Approve</button>}
                {s.status === 'pending' && <button className="btn ghost sm" onClick={() => reject(s)}>Reject</button>}
                {s.status === 'approved' && <button className="btn ghost sm" onClick={() => patch(s.slug, { verified: !s.verified })}>{s.verified ? 'Unverify' : 'Verify'}</button>}
                {s.status === 'approved' && <button className="btn ghost sm" onClick={() => patch(s.slug, { featured: !s.featured })}>{s.featured ? 'Unfeature' : 'Feature'}</button>}
                {s.type === 'nursery' && s.status === 'approved' && !s.demo && <button className="btn ghost sm" onClick={() => setAccredit(s)}>Accreditation</button>}
                <button className="btn ghost sm" onClick={() => { if (!s.active || confirm(`Suspend ${s.name}? Its listings will be taken off sale.`)) patch(s.slug, { active: !s.active }) }}>{s.active ? 'Suspend' : 'Activate'}</button>
                {status === 'approved' && <Link className="btn ghost sm" to={`/store/${s.slug}`}>View</Link>}
              </>}</td>
            </tr>
          )
        })}
        {!rows.length && <tr><td colSpan={8} className="muted">{data.length ? 'No suppliers match your search.' : 'No suppliers yet.'}</td></tr>}
      </tbody></table>
    </div>
    {docs && <Documents store={docs} onClose={() => setDocs(null)} />}
    {accredit && <Accreditation store={accredit} onClose={() => setAccredit(null)} />}
  </>)
}

function Approvals() {
  const { data = [] } = useList('admin-approvals', '/admin/product-approvals')
  const act = useAct()
  const decide = (p, approve) => {
    const note = approve ? '' : ask(`Why are you rejecting ${p.name}?`)
    if (!approve && !note) return
    act.mutate({ path: `/admin/product-approvals/${p.slug}`, body: { approve, note } })
  }
  return (
    <div className="card pad table-wrap">
      <table><thead><tr><th>Product</th><th>Store</th><th>Details to check</th><th>Licence</th><th>Action</th></tr></thead><tbody>
        {data.map((p) => (
          <tr key={p.slug}>
            <td><b>{p.name}</b><div className="muted">{p.brand} · {p.category.replace(/-/g, ' ')}</div></td>
            <td>{p.storeName}</td>
            <td><div>{p.activeIngredient || <span className="muted">No active ingredient given</span>}</div><div className="muted"><b>Dosage:</b> {p.dosage}<br /><b>Precautions:</b> {p.precautions}</div></td>
            <td>{p.licence || '—'}</td>
            <td className="sup-actions"><button className="btn sm" onClick={() => decide(p, true)}>Approve</button> <button className="btn ghost sm" onClick={() => decide(p, false)}>Reject</button></td>
          </tr>
        ))}
        {!data.length && <tr><td colSpan={5} className="muted">No regulated listings are waiting for approval.</td></tr>}
      </tbody></table>
    </div>
  )
}

function Orders() {
  const { data = [] } = useList('admin-supplier-orders', '/admin/supplier-orders')
  const delivered = data.filter((o) => o.status === 'delivered')
  return (<>
    <p className="muted">Delivered: {inr(delivered.reduce((s, o) => s + o.subtotal, 0))} in sales, {inr(delivered.reduce((s, o) => s + o.commission, 0))} commission due.</p>
    <div className="card pad table-wrap">
      <table><thead><tr><th>Order</th><th>Store</th><th>Customer</th><th>Amount</th><th>Commission</th><th>Status</th></tr></thead><tbody>
        {data.map((o) => <tr key={o.id}><td><b>{o.number}</b><div className="muted">{o.date}</div></td><td>{o.store_name}</td><td>{o.customer}</td><td>{inr(o.subtotal)}</td><td>{inr(o.commission)} <span className="muted">({o.commission_pct}%)</span></td><td>{badge(o.status)}</td></tr>)}
        {!data.length && <tr><td colSpan={6} className="muted">No supplier orders yet.</td></tr>}
      </tbody></table>
    </div>
  </>)
}

function Complaints() {
  const { data = [] } = useList('admin-complaints', '/admin/complaints')
  const act = useAct()
  const resolve = (c) => { const reply = ask('Reply to the customer'); if (reply) act.mutate({ path: `/admin/complaints/${c.id}`, body: { status: 'resolved', reply } }) }
  return (
    <div className="card pad table-wrap">
      <table><thead><tr><th>Date</th><th>Store</th><th>Customer</th><th>Complaint</th><th>Status</th><th /></tr></thead><tbody>
        {data.map((c) => (
          <tr key={c.id}>
            <td className="muted">{c.date}</td><td>{c.store_name}</td><td>{c.customer}<div className="muted">{c.contact}</div></td>
            <td><b>{c.subject}</b><div>{c.message}</div>{c.reply && <div className="muted">Reply: {c.reply}</div>}</td><td>{badge(c.status)}</td>
            <td className="sup-actions">{c.status === 'open' ? <button className="btn sm" onClick={() => resolve(c)}>Resolve</button> : <button className="btn ghost sm" onClick={() => act.mutate({ path: `/admin/complaints/${c.id}`, body: { status: 'open', reply: c.reply } })}>Reopen</button>}</td>
          </tr>
        ))}
        {!data.length && <tr><td colSpan={6} className="muted">No complaints.</td></tr>}
      </tbody></table>
    </div>
  )
}

export default function AdminSuppliers() {
  const [tab, setTab] = useState('stores')
  const View = { stores: Suppliers, products: Approvals, orders: Orders, complaints: Complaints, schemes: AdminSchemes }[tab]
  return (
    <div className="adm-page">
      <div className="admin-head"><div><h2>Suppliers</h2><p className="muted">Approve and verify stores, check regulated listings, follow orders, handle complaints and keep government schemes current. Customers can apply from “Sell on KrishMitra”.</p></div></div>
      <div className="sup-tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      <View />
    </div>
  )
}
