import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { BUYER_KEYS, BUYER_TYPES, LISTING_STATUS, OFFER_BADGE, OFFER_STATUS } from '../lib/market'
import Icon from '../components/Icon'

const d = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

function Search({ value, onChange, placeholder }) {
  return <label className="ordl-search"><Icon name="search" size={17} /><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
}
const hit = (q, ...parts) => !q.trim() || parts.filter(Boolean).join(' ').toLowerCase().includes(q.trim().toLowerCase())

function Buyers() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [only, setOnly] = useState('')
  const { data: rows = [], isLoading } = useQuery({ queryKey: ['admin-buyers'], queryFn: () => call('/admin/market/buyers') })
  const verify = useMutation({
    mutationFn: ({ id, verified }) => call(`/admin/market/buyers/${id}`, { verified }, 'PATCH'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-buyers'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); qc.invalidateQueries({ queryKey: ['fm-buyers'] }) },
    onError: (e) => toast(e.message),
  })
  const list = rows.filter((b) => (!type || b.buyer_type === type) && (!only || (only === 'pending' ? !b.verified : b.verified)) && hit(q, b.business_name, b.owner, b.phone, b.district, b.state, b.buys.join(' ')))
  return (
    <div className="adm-card ordl-card">
      <div className="ordl-bar">
        <Search value={q} onChange={setQ} placeholder="Search buyers, owners, places…" />
        <span className="muted ordl-count">{list.length} buyer{list.length === 1 ? '' : 's'}</span>
        <span className="adm-spacer" />
        <label className="adm-select"><span className="sr">Type</span><select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{BUYER_KEYS.map((k) => <option key={k} value={k}>{BUYER_TYPES[k].label}</option>)}</select></label>
        <label className="adm-select"><span className="sr">Verification</span><select value={only} onChange={(e) => setOnly(e.target.value)}><option value="">All</option><option value="pending">Waiting for verification</option><option value="done">Verified</option></select></label>
      </div>
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table className="ot">
          <thead><tr><th>Business</th><th>Type</th><th>Owner</th><th>Location</th><th>Buys</th><th>Registered</th><th>Verification</th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.user_id}>
                <td><b>{b.business_name}</b><small className="muted">{b.about || '—'}</small></td>
                <td>{BUYER_TYPES[b.buyer_type]?.short}</td>
                <td>{b.owner}<small className="muted">{b.phone || b.email || '—'}</small></td>
                <td>{b.district}, {b.state}</td>
                <td className="muted">{b.buys.join(', ') || '—'}</td>
                <td className="nw">{d(b.created_at)}</td>
                <td>
                  {b.verified
                    ? <button className="badge" style={{ cursor: 'pointer', border: 0 }} onClick={() => verify.mutate({ id: b.user_id, verified: false })} title="Click to remove verification"><Icon name="check" size={12} /> Verified</button>
                    : <button className="btn sm" onClick={() => verify.mutate({ id: b.user_id, verified: true })} disabled={verify.isPending}>Verify</button>}
                </td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan={7} className="muted">Loading buyers…</td></tr>}
            {!isLoading && !list.length && <tr><td colSpan={7} className="muted">No buyers match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Listings() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const { data: rows = [], isLoading } = useQuery({ queryKey: ['admin-listings'], queryFn: () => call('/admin/market/listings') })
  const change = useMutation({
    mutationFn: ({ n, s }) => call(`/admin/market/listings/${n}/status`, { status: s }, 'PATCH'),
    onSuccess: () => { toast('Listing updated'); qc.invalidateQueries({ queryKey: ['admin-listings'] }); qc.invalidateQueries({ queryKey: ['fm-listings'] }) },
    onError: (e) => toast(e.message),
  })
  const list = rows.filter((l) => (!status || l.status === status) && hit(q, l.number, l.crop, l.variety, l.farmer_name, l.district, l.state))
  return (
    <div className="adm-card ordl-card">
      <div className="ordl-bar">
        <Search value={q} onChange={setQ} placeholder="Search crop, farmer, place…" />
        <span className="muted ordl-count">{list.length} listing{list.length === 1 ? '' : 's'}</span>
        <span className="adm-spacer" />
        <label className="adm-select"><span className="sr">Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{Object.entries(LISTING_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table className="ot">
          <thead><tr><th>Listing</th><th>Farmer</th><th className="num">Quantity</th><th className="num">Asking price</th><th>Location</th><th>Posted</th><th>Status</th></tr></thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.number}>
                <td><b>{l.crop}</b>{l.variety && <span className="muted"> · {l.variety}</span>}<small className="muted">{l.number} · Grade {l.grade}{l.organic ? ' · Organic' : ''}</small></td>
                <td>{l.farmer_name}<small className="muted">{l.farmer_phone || '—'}</small></td>
                <td className="num">{l.quantity} {l.unit}</td>
                <td className="num"><b>{inr(l.price)}</b>/{l.unit}</td>
                <td>{l.district}, {l.state}</td>
                <td className="nw">{d(l.created_at)}</td>
                <td>
                  <select className={`st st-${l.status === 'active' ? 'delivered' : l.status === 'removed' ? 'cancelled' : l.status === 'sold' ? 'confirmed' : 'placed'}`} value={l.status} disabled={change.isPending} onChange={(e) => change.mutate({ n: l.number, s: e.target.value })} aria-label={`Status of listing ${l.number}`}>
                    {Object.entries(LISTING_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan={7} className="muted">Loading listings…</td></tr>}
            {!isLoading && !list.length && <tr><td colSpan={7} className="muted">No listings match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Offers() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const { data: rows = [], isLoading } = useQuery({ queryKey: ['admin-offers'], queryFn: () => call('/admin/market/offers'), refetchInterval: 20000 })
  const list = rows.filter((o) => (!status || o.status === status) && hit(q, o.number, o.crop, o.buyer.business_name, o.buyer_name, o.farmer_name))
  return (
    <div className="adm-card ordl-card">
      <div className="ordl-bar">
        <Search value={q} onChange={setQ} placeholder="Search offer, crop, buyer, farmer…" />
        <span className="muted ordl-count">{list.length} offer{list.length === 1 ? '' : 's'}</span>
        <span className="adm-spacer" />
        <label className="adm-select"><span className="sr">Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{Object.entries(OFFER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table className="ot">
          <thead><tr><th>Offer</th><th>Buyer</th><th>Farmer</th><th className="num">Quantity</th><th className="num">Offered price</th><th className="num">Total</th><th>Status</th></tr></thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.number}>
                <td><b>{o.crop}</b><small className="muted">{o.number} · {d(o.created_at)}</small></td>
                <td>{o.buyer.business_name}<small className="muted">{BUYER_TYPES[o.buyer.buyer_type]?.short}{o.buyer.verified ? ' · Verified' : ' · Unverified'}</small></td>
                <td>{o.farmer_name}</td>
                <td className="num">{o.quantity} {o.unit}</td>
                <td className="num">{inr(o.price)}<small className="muted">asked {inr(o.listing_price)}</small></td>
                <td className="num"><b>{inr(o.total)}</b></td>
                <td><span className={OFFER_BADGE[o.status]}>{OFFER_STATUS[o.status]}</span></td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan={7} className="muted">Loading offers…</td></tr>}
            {!isLoading && !list.length && <tr><td colSpan={7} className="muted">No offers match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const TABS = [['buyers', 'Buyers'], ['listings', 'Listings'], ['offers', 'Offers']]

export default function AdminMarket() {
  const [sp, setSp] = useSearchParams()
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'buyers'
  return (
    <div className="ordl">
      <div className="adm-title">
        <div><h1>Farm-to-Market</h1><p className="muted">Verify buyers, moderate produce listings and watch offers between farmers and buyers.</p></div>
        <div className="adm-seg" role="tablist" aria-label="Market sections">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setSp(k === 'buyers' ? {} : { tab: k }, { replace: true })}>{l}</button>)}
        </div>
      </div>
      {tab === 'buyers' && <Buyers />}
      {tab === 'listings' && <Listings />}
      {tab === 'offers' && <Offers />}
    </div>
  )
}
