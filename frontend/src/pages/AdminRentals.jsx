import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Field, Modal } from '../components/ui'
import Icon from '../components/Icon'

const STATUS = { requested: 'Requested', confirmed: 'Confirmed', active: 'On rent', returned: 'Returned', cancelled: 'Cancelled' }
const STATUSES = Object.keys(STATUS)
const CARDS = [['requested', 'Requested', 's-placed', 'bell'], ['confirmed', 'Confirmed', 's-confirmed', 'check'], ['active', 'On rent', 's-shipped', 'tractor'], ['returned', 'Returned', 's-delivered', 'box']]
const PAGE = 10
const d = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

function SearchBox({ value, onChange, placeholder }) {
  return <label className="ordl-search"><Icon name="search" size={17} /><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
}

// Add / edit one piece of equipment.
function EquipmentForm({ item, onClose, onSaved }) {
  const { toast } = useApp()
  const editing = !!item
  const [f, setF] = useState({
    name: item?.name || '', icon: item?.icon || 'tractor', rate: item?.rate ?? '', deposit: item?.deposit ?? 0, units: item?.units ?? 1,
    description: item?.desc || '', details: item?.details || '', images: (item?.images || []).join('\n'),
    specs: (item?.specs || []).map(([k, v]) => `${k}: ${v}`).join('\n'), active: item?.active ?? true,
  })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const mut = useMutation({
    mutationFn: () => {
      const body = {
        name: f.name.trim(), icon: f.icon, rate: Number(f.rate), deposit: Number(f.deposit) || 0, units: Number(f.units) || 1, description: f.description, details: f.details, active: f.active,
        images: f.images.split('\n').map((x) => x.trim()).filter(Boolean),
        specs: f.specs.split('\n').map((l) => { const i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null }).filter((x) => x && x[1]),
      }
      return editing ? call(`/admin/rentals/${item.id}`, body, 'PATCH') : call('/admin/rentals', body)
    },
    onSuccess: () => { toast(editing ? 'Equipment updated' : 'Equipment added'); onSaved() },
    onError: (e) => setErr(e.message),
  })
  return (
    <Modal onClose={onClose} label={editing ? 'Edit equipment' : 'Add equipment'}>
      <h3 style={{ marginTop: 0 }}>{editing ? `Edit ${item.name}` : 'Add rental equipment'}</h3>
      <form className="form" onSubmit={(e) => { e.preventDefault(); setErr(''); mut.mutate() }}>
        <div className="two"><Field label="Name"><input required minLength={2} value={f.name} onChange={set('name')} /></Field>
          <Field label="Type"><select value={f.icon} onChange={set('icon')}><option value="tractor">Tractor / machinery</option><option value="spray">Sprayer</option></select></Field></div>
        <div className="two"><Field label="Rent per day (₹)"><input required type="number" min={1} value={f.rate} onChange={set('rate')} /></Field>
          <Field label="Refundable deposit (₹)"><input type="number" min={0} value={f.deposit} onChange={set('deposit')} /></Field></div>
        <div className="two"><Field label="Units we own"><input type="number" min={1} max={500} value={f.units} onChange={set('units')} /></Field>
          <Field label="Listing"><select value={f.active ? 'on' : 'off'} onChange={(e) => setF({ ...f, active: e.target.value === 'on' })}><option value="on">Shown to customers</option><option value="off">Hidden</option></select></Field></div>
        <Field label="Short description"><input maxLength={400} value={f.description} onChange={set('description')} /></Field>
        <Field label="Full description"><textarea rows={3} maxLength={3000} value={f.details} onChange={set('details')} /></Field>
        <Field label="Specifications (one per line, “Label: value”)"><textarea rows={3} value={f.specs} onChange={set('specs')} placeholder={'Power: 35 HP\nFuel: Diesel'} /></Field>
        <Field label="Image paths or URLs (one per line)"><textarea rows={2} value={f.images} onChange={set('images')} placeholder="/img/cats/farm-equipment.jpg" /></Field>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn block" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : editing ? 'Save changes' : 'Add equipment'}</button>
      </form>
    </Modal>
  )
}

function Bookings() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [sp, setSp] = useSearchParams()
  const status = sp.get('status') || ''
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const { data: rows = [], isLoading, isError, refetch } = useQuery({ queryKey: ['admin-bookings'], queryFn: () => call('/admin/rental-bookings'), refetchInterval: 20000 })
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, rows.filter((b) => b.status === s).length])), [rows])
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter((b) => (!status || b.status === status) && (!t || `${b.number} ${b.item} ${b.customer} ${b.name} ${b.phone} ${b.pincode}`.toLowerCase().includes(t)))
  }, [rows, q, status])
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), cur = Math.min(page, pages)
  const shown = list.slice((cur - 1) * PAGE, cur * PAGE)
  const setStatus = useMutation({
    mutationFn: ({ number, s }) => call(`/admin/rental-bookings/${number}/status`, { status: s }, 'PATCH'),
    onSuccess: (_, v) => { toast(`Booking ${v.number} marked ${STATUS[v.s].toLowerCase()}`); qc.invalidateQueries({ queryKey: ['admin-bookings'] }); qc.invalidateQueries({ queryKey: ['admin-rentals'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); qc.invalidateQueries({ queryKey: ['my-rentals'] }) },
    onError: (e) => toast(e.message),
  })
  const pick = (s) => { const n = new URLSearchParams(sp); s ? n.set('status', s) : n.delete('status'); setSp(n, { replace: true }); setPage(1) }
  return (
    <>
      <div className="stc">
        {CARDS.map(([k, label, cls, icon]) => (
          <button key={k} className={`stc-card ${cls} ${status === k ? 'on' : ''}`} onClick={() => pick(status === k ? '' : k)} aria-pressed={status === k}>
            <span className="stc-h"><Icon name={icon} size={16} />{label}</span>
            <span className="stc-b"><b>{counts[k]}</b><small>bookings</small></span>
          </button>
        ))}
      </div>
      <div className="adm-card ordl-card">
        <div className="ordl-bar">
          <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Search booking, equipment, customer…" />
          <span className="muted ordl-count">{list.length} booking{list.length === 1 ? '' : 's'}</span>
          <span className="adm-spacer" />
          <label className="adm-select"><span className="sr">Status</span><select value={status} onChange={(e) => pick(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</select></label>
        </div>
        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table className="ot">
            <thead><tr><th>Booking</th><th>Equipment</th><th>Customer</th><th>Dates</th><th className="num">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {shown.map((b) => (
                <tr key={b.number}>
                  <td><b>{b.number}</b><small className="muted">{new Date(b.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></td>
                  <td>{b.item}</td>
                  <td><b>{b.name}</b><small className="muted">{b.phone} · PIN {b.pincode}</small></td>
                  <td className="nw">{d(b.start_date)} – {d(b.end_date)}<small className="muted">{b.days} day{b.days > 1 ? 's' : ''}</small></td>
                  <td className="num"><b>{inr(b.rent)}</b><small className="muted">+ {inr(b.deposit)} deposit</small></td>
                  <td>
                    <select className={`st st-${b.status}`} value={b.status} disabled={setStatus.isPending} onChange={(e) => setStatus.mutate({ number: b.number, s: e.target.value })} aria-label={`Status of booking ${b.number}`}>
                      {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {isLoading && <tr><td colSpan={6} className="muted">Loading bookings…</td></tr>}
              {isError && <tr><td colSpan={6}>Could not load bookings. <button className="link-btn" onClick={() => refetch()}>Try again</button></td></tr>}
              {!isLoading && !isError && !list.length && <tr><td colSpan={6} className="muted">No bookings match.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pager"><span className="muted">Page {cur} of {pages}</span>
          <button className="adm-ib sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page"><Icon name="arrow" size={15} style={{ transform: 'scaleX(-1)' }} /></button>
          <button className="adm-ib sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page"><Icon name="arrow" size={15} /></button>
        </div>
      </div>
    </>
  )
}

function Equipment() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [form, setForm] = useState(null) // null | 'new' | item
  const { data: items = [], isLoading, isError, refetch } = useQuery({ queryKey: ['admin-rentals'], queryFn: () => call('/admin/rentals') })
  const list = items.filter((r) => !q.trim() || `${r.name} ${r.desc}`.toLowerCase().includes(q.trim().toLowerCase()))
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-rentals'] }); qc.invalidateQueries({ queryKey: ['rentals'] }) }
  const toggle = useMutation({ mutationFn: (r) => call(`/admin/rentals/${r.id}`, { active: !r.active }, 'PATCH'), onSuccess: refresh, onError: (e) => toast(e.message) })
  const del = useMutation({ mutationFn: (r) => call(`/admin/rentals/${r.id}`, undefined, 'DELETE'), onSuccess: () => { toast('Equipment deleted'); refresh() }, onError: (e) => toast(e.message) })
  return (
    <div className="adm-card ordl-card">
      <div className="ordl-bar">
        <SearchBox value={q} onChange={setQ} placeholder="Search equipment…" />
        <span className="muted ordl-count">{list.length} item{list.length === 1 ? '' : 's'}</span>
        <span className="adm-spacer" />
        <button className="btn sm" onClick={() => setForm('new')}><Icon name="plus" size={16} /> Add equipment</button>
      </div>
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table className="ot">
          <thead><tr><th>Equipment</th><th className="num">Rent / day</th><th className="num">Deposit</th><th className="num">Units</th><th className="num">Open bookings</th><th>Listing</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td><b>{r.name}</b><small className="muted">{r.desc || '—'}</small></td>
                <td className="num"><b>{inr(r.rate)}</b></td><td className="num">{inr(r.deposit)}</td><td className="num">{r.units}</td><td className="num">{r.open_bookings}</td>
                <td><button className={`badge ${r.active ? '' : 'warn'}`} style={{ cursor: 'pointer', border: 0 }} onClick={() => toggle.mutate(r)} aria-pressed={r.active} title="Click to show or hide on the Rentals page">{r.active ? 'Shown' : 'Hidden'}</button></td>
                <td className="nw">
                  <button className="adm-ib sm" onClick={() => setForm(r)} aria-label={`Edit ${r.name}`} title="Edit"><Icon name="edit" size={15} /></button>{' '}
                  <button className="adm-ib sm" onClick={() => { if (confirm(`Delete ${r.name}?`)) del.mutate(r) }} aria-label={`Delete ${r.name}`} title="Delete"><Icon name="trash" size={15} /></button>
                </td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan={7} className="muted">Loading equipment…</td></tr>}
            {isError && <tr><td colSpan={7}>Could not load equipment. <button className="link-btn" onClick={() => refetch()}>Try again</button></td></tr>}
            {!isLoading && !isError && !list.length && <tr><td colSpan={7} className="muted">No equipment found.</td></tr>}
          </tbody>
        </table>
      </div>
      {form && <EquipmentForm item={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); refresh() }} />}
    </div>
  )
}

export default function AdminRentals() {
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') === 'equipment' ? 'equipment' : 'bookings'
  const go = (t) => { const n = new URLSearchParams(); if (t === 'equipment') n.set('tab', 'equipment'); setSp(n, { replace: true }) }
  return (
    <div className="ordl">
      <div className="adm-title">
        <div><h1>Rentals</h1><p className="muted">Manage equipment for hire and the bookings customers make.</p></div>
        <div className="adm-seg" role="tablist" aria-label="Rentals sections">
          <button role="tab" aria-selected={tab === 'bookings'} className={tab === 'bookings' ? 'on' : ''} onClick={() => go('bookings')}>Bookings</button>
          <button role="tab" aria-selected={tab === 'equipment'} className={tab === 'equipment' ? 'on' : ''} onClick={() => go('equipment')}>Equipment</button>
        </div>
      </div>
      {tab === 'bookings' ? <Bookings /> : <Equipment />}
    </div>
  )
}
