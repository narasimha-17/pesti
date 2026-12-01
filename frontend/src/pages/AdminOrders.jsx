import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Modal } from '../components/ui'
import Icon from '../components/Icon'

export const STATUS = { placed: 'Awaiting confirmation', confirmed: 'Confirmed', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' }
const STATUSES = Object.keys(STATUS)
const CARDS = [['placed', 'Awaiting confirmation', 'check'], ['confirmed', 'Confirmed', 'box'], ['shipped', 'On the way', 'truck'], ['delivered', 'Delivered', 'star']]
const SORTS = { new: 'Newest first', old: 'Oldest first', high: 'Price: high to low', low: 'Price: low to high' }
const PAGE = 10
const fmt = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

function StatusSelect({ o, onChange, disabled }) {
  return (
    <select className={`st st-${o.status}`} value={o.status} disabled={disabled} onChange={(e) => onChange(o.number, e.target.value)} aria-label={`Status of order ${o.number}`}>
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
    </select>
  )
}

function Details({ o, onClose, onStatus, busy }) {
  const a = o.address || {}
  const sub = o.items.reduce((s, i) => s + i.price * i.qty, 0)
  const adj = o.total - sub
  return (
    <Modal onClose={onClose} label={`Order ${o.number}`}>
      <div className="od">
        <span className="ock-eyebrow">Order</span>
        <h3>{o.number}</h3>
        <p className="muted">Placed {fmt(o.created_at)} · {o.payment || 'Payment method not recorded'}{o.delivery ? ` · ${o.delivery === 'express' ? 'Express' : 'Standard'} delivery` : ''}{o.coupon ? ` · Coupon ${o.coupon}` : ''}</p>
        <div className="od-grid">
          <div><h4>Customer</h4><b>{o.customer}</b><span>{o.customer_phone || '—'}</span></div>
          <div><h4>Deliver to</h4><b>{a.name || o.customer}</b><span>{[a.line1, a.village, a.district, a.state].filter(Boolean).join(', ')}{a.pincode ? ` – ${a.pincode}` : ''}</span></div>
          <div><h4>Status</h4><StatusSelect o={o} onChange={onStatus} disabled={busy} /></div>
        </div>
        <table className="od-items"><thead><tr><th>Item</th><th>Pack</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead><tbody>
          {o.items.map((i, n) => <tr key={n}><td>{i.name}</td><td>{i.pack}</td><td className="num">{i.qty}</td><td className="num">{inr(i.price * i.qty)}</td></tr>)}
        </tbody></table>
        <dl className="od-tot">
          <dt>Items</dt><dd>{inr(sub)}</dd>
          {adj !== 0 && <><dt>{adj > 0 ? 'Delivery' : 'Discount'}</dt><dd>{adj > 0 ? inr(adj) : `−${inr(-adj)}`}</dd></>}
          <dt className="t">Total</dt><dd className="t">{inr(o.total)}</dd>
        </dl>
      </div>
    </Modal>
  )
}

export default function AdminOrders() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || '', status = sp.get('status') || '', pay = sp.get('pay') || '', sort = sp.get('sort') || 'new'
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState([])
  const [bulk, setBulk] = useState('confirmed')
  const [view, setView] = useState(null) // order number shown in the details sheet
  const { data: orders = [], isLoading, isError, refetch } = useQuery({ queryKey: ['admin-orders'], queryFn: () => call('/admin/orders'), refetchInterval: 20000 })

  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); setPage(1) }
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, orders.filter((o) => o.status === s).length])), [orders])
  const weekAgo = Date.now() - 7 * 864e5
  const thisWeek = (s) => orders.filter((o) => o.status === s && new Date(o.created_at).getTime() > weekAgo).length
  const payments = useMemo(() => [...new Set(orders.map((o) => o.payment).filter(Boolean))].sort(), [orders])

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    let r = orders.filter((o) =>
      (!status || o.status === status) && (!pay || o.payment === pay) &&
      (!t || `${o.number} ${o.customer} ${o.customer_phone || ''} ${o.category} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(t)))
    const by = { new: (a, b) => b.created_at.localeCompare(a.created_at), old: (a, b) => a.created_at.localeCompare(b.created_at), high: (a, b) => b.total - a.total, low: (a, b) => a.total - b.total }
    return [...r].sort(by[sort] || by.new)
  }, [orders, q, status, pay, sort])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = Math.min(page, pages)
  const shown = rows.slice((cur - 1) * PAGE, cur * PAGE)
  const activeFilters = [q && ['q', `“${q}”`], status && ['status', STATUS[status]], pay && ['pay', pay]].filter(Boolean)

  const setStatus = useMutation({
    mutationFn: ({ number, status: s }) => call(`/admin/orders/${number}/status`, { status: s }, 'PATCH'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-orders'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); qc.invalidateQueries({ queryKey: ['orders'] }) },
    onError: (e) => toast(e.message),
  })
  const change = (number, s) => setStatus.mutate({ number, status: s }, { onSuccess: () => toast(`Order ${number} marked ${STATUS[s].toLowerCase()}`) })
  const applyBulk = async () => {
    const list = [...sel]
    try { await Promise.all(list.map((number) => call(`/admin/orders/${number}/status`, { status: bulk }, 'PATCH'))) } catch (e) { toast(e.message) }
    setSel([]); toast(`${list.length} order${list.length > 1 ? 's' : ''} marked ${STATUS[bulk].toLowerCase()}`)
    qc.invalidateQueries({ queryKey: ['admin-orders'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] })
  }
  const allOn = shown.length > 0 && shown.every((o) => sel.includes(o.number))
  const toggleAll = () => setSel(allOn ? sel.filter((n) => !shown.some((o) => o.number === n)) : [...new Set([...sel, ...shown.map((o) => o.number)])])

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['Order number', 'Date', 'Customer', 'Phone', 'Category', 'Items', 'Total (INR)', 'Payment', 'Status']
    const lines = rows.map((o) => [o.number, fmt(o.created_at), o.customer, o.customer_phone, o.category, o.items.map((i) => `${i.name} (${i.pack}) x${i.qty}`).join('; '), o.total, o.payment, STATUS[o.status]].map(esc).join(','))
    const url = URL.createObjectURL(new Blob([[head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `orders-${new Date().toISOString().slice(0, 10)}.csv` })
    a.click(); URL.revokeObjectURL(url)
  }
  const open = orders.find((o) => o.number === view)

  return (
    <div className="ordl">
      <div className="adm-title"><div><h1>Order list</h1><p className="muted">Confirm, ship and track every order.</p></div></div>

      <div className="stc">
        {CARDS.map(([k, label, icon]) => (
          <button key={k} className={`stc-card s-${k} ${status === k ? 'on' : ''}`} onClick={() => setParam('status', status === k ? '' : k)} aria-pressed={status === k}>
            <span className="stc-h"><Icon name={icon} size={16} />{label}</span>
            <span className="stc-b"><b>{counts[k]}</b><small>{thisWeek(k)} in the last 7 days</small></span>
          </button>
        ))}
      </div>

      <div className="adm-card ordl-card">
        <div className="ordl-bar">
          <label className="ordl-search"><Icon name="search" size={17} /><input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="Search order, customer, product…" aria-label="Search orders" /></label>
          <span className="muted ordl-count">{rows.length} order{rows.length === 1 ? '' : 's'}</span>
          <span className="adm-spacer" />
          <button className="btn ghost sm" onClick={exportCsv} disabled={!rows.length}><Icon name="receipt" size={15} /> Export CSV</button>
          <label className="adm-select"><span className="sr">Sort</span><select value={sort} onChange={(e) => setParam('sort', e.target.value === 'new' ? '' : e.target.value)}>{Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>Sort: {l}</option>)}</select></label>
        </div>
        <div className="ordl-filters">
          <label className="adm-select"><span className="sr">Status</span><select value={status} onChange={(e) => setParam('status', e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</select></label>
          <label className="adm-select"><span className="sr">Payment</span><select value={pay} onChange={(e) => setParam('pay', e.target.value)}><option value="">All payments</option>{payments.map((p) => <option key={p}>{p}</option>)}</select></label>
          {activeFilters.map(([k, label]) => <button key={k} className="fchip" onClick={() => setParam(k, '')}>{label} <Icon name="x" size={12} /></button>)}
          {activeFilters.length > 1 && <button className="link-btn" onClick={() => { setSp({}, { replace: true }); setPage(1) }}>Clear all ({activeFilters.length})</button>}
        </div>

        {sel.length > 0 && (
          <div className="bulk" role="region" aria-label="Bulk actions">
            <b>{sel.length} selected</b>
            <label className="adm-select"><span className="sr">Set status</span><select value={bulk} onChange={(e) => setBulk(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>Mark as {STATUS[s].toLowerCase()}</option>)}</select></label>
            <button className="btn sm" onClick={applyBulk}>Apply</button>
            <button className="link-btn" onClick={() => setSel([])}>Clear selection</button>
          </div>
        )}

        <div className="table-wrap">
          <table className="ot">
            <thead><tr>
              <th className="ck"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all orders on this page" /></th>
              <th>Order number</th><th>Customer</th><th>Category</th><th className="num">Price</th><th>Date</th><th>Payment</th><th>Status</th><th />
            </tr></thead>
            <tbody>
              {shown.map((o) => (
                <tr key={o.number} className={sel.includes(o.number) ? 'sel' : ''}>
                  <td className="ck"><input type="checkbox" checked={sel.includes(o.number)} onChange={() => setSel(sel.includes(o.number) ? sel.filter((n) => n !== o.number) : [...sel, o.number])} aria-label={`Select order ${o.number}`} /></td>
                  <td><b>{o.number}</b></td>
                  <td><b>{o.customer}</b><small className="muted">{o.customer_phone || '—'}</small></td>
                  <td>{o.category}</td>
                  <td className="num"><b>{inr(o.total)}</b></td>
                  <td className="nw">{fmt(o.created_at)}</td>
                  <td>{o.payment || <span className="muted">—</span>}</td>
                  <td><StatusSelect o={o} onChange={change} disabled={setStatus.isPending} /></td>
                  <td><button className="adm-ib sm" onClick={() => setView(o.number)} aria-label={`View order ${o.number}`} title="View details"><Icon name="arrow" size={15} style={{ transform: 'rotate(-45deg)' }} /></button></td>
                </tr>
              ))}
              {isLoading && <tr><td colSpan={9} className="muted">Loading orders…</td></tr>}
              {isError && <tr><td colSpan={9}>Could not load orders. <button className="link-btn" onClick={() => refetch()}>Try again</button></td></tr>}
              {!isLoading && !isError && !rows.length && <tr><td colSpan={9} className="muted">No orders match these filters.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span className="muted">Page {cur} of {pages}</span>
          <button className="adm-ib sm" disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Previous page"><Icon name="arrow" size={15} style={{ transform: 'scaleX(-1)' }} /></button>
          <button className="adm-ib sm" disabled={cur >= pages} onClick={() => setPage(cur + 1)} aria-label="Next page"><Icon name="arrow" size={15} /></button>
        </div>
      </div>

      {open && <Details o={open} onClose={() => setView(null)} onStatus={change} busy={setStatus.isPending} />}
    </div>
  )
}
