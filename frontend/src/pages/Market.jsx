import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { BUYER_KEYS, BUYER_TYPES, CROP_SUGGESTIONS, GRADES, LISTING_STATUS, OFFER_BADGE, OFFER_STATUS, UNITS } from '../lib/market'
import { Empty, Field, Modal } from '../components/ui'
import Icon from '../components/Icon'

const ready = (iso) => {
  if (!iso || iso <= new Date().toISOString().slice(0, 10)) return 'Ready now'
  return `Ready from ${new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}
const ago = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function Verified({ ok }) {
  return ok ? <span className="fm-ver" title="Verified by our team"><Icon name="check" size={12} /> Verified</span> : <span className="fm-ver no" title="Not yet verified">Unverified</span>
}

// ---------- forms ----------
function ProfileForm({ profile, onClose }) {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [f, setF] = useState({ business_name: profile?.business_name || '', buyer_type: profile?.buyer_type || 'wholesale', district: profile?.district || '', state: profile?.state || '', buys: (profile?.buys || []).join(', '), about: profile?.about || '' })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const mut = useMutation({
    mutationFn: () => call('/market/buyer-profile', { ...f, buys: f.buys.split(',').map((x) => x.trim()).filter(Boolean) }, 'PUT'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fm-profile'] }); qc.invalidateQueries({ queryKey: ['fm-buyers'] }); toast(profile ? 'Buyer profile updated' : 'Buyer profile created. Our team will verify it soon.'); onClose() },
    onError: (e) => setErr(e.message),
  })
  return (
    <Modal onClose={onClose} label="Buyer profile">
      <h3 style={{ marginTop: 0 }}>{profile ? 'Edit buyer profile' : 'Register as a buyer'}</h3>
      <p className="muted" style={{ marginTop: -6 }}>Farmers see this when you make an offer. Verified buyers are listed in the directory.</p>
      <form className="form" onSubmit={(e) => { e.preventDefault(); setErr(''); mut.mutate() }}>
        <Field label="Business name"><input required minLength={2} value={f.business_name} onChange={set('business_name')} /></Field>
        <Field label="What kind of buyer are you?"><select value={f.buyer_type} onChange={set('buyer_type')}>{BUYER_KEYS.map((k) => <option key={k} value={k}>{BUYER_TYPES[k].label}</option>)}</select></Field>
        <div className="two"><Field label="District"><input required value={f.district} onChange={set('district')} /></Field><Field label="State"><input required value={f.state} onChange={set('state')} /></Field></div>
        <Field label="Crops you buy (comma separated)"><input value={f.buys} onChange={set('buys')} placeholder="Tomato, Chilli, Maize" /></Field>
        <Field label="About your business"><textarea rows={3} maxLength={400} value={f.about} onChange={set('about')} /></Field>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn block" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : profile ? 'Save changes' : 'Create buyer profile'}</button>
      </form>
    </Modal>
  )
}

function ListingForm({ item, onClose }) {
  const { user, toast } = useApp()
  const qc = useQueryClient()
  const editing = !!item
  const [f, setF] = useState({
    crop: item?.crop || '', variety: item?.variety || '', grade: item?.grade || 'A', quantity: item?.quantity ?? '', unit: item?.unit || 'quintal', price: item?.price ?? '', min_order: item?.min_order ?? 1,
    district: item?.district || user?.address?.district || '', state: item?.state || user?.address?.state || '', available_from: item?.available_from || '', organic: item?.organic || false, description: item?.description || '',
  })
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, quantity: Number(f.quantity), price: Number(f.price), min_order: Number(f.min_order) || 1, available_from: f.available_from || null }
      if (editing) { const { crop, unit, district, state, ...rest } = body; return call(`/market/listings/${item.number}`, rest, 'PATCH') }
      return call('/market/listings', body)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fm-mine'] }); qc.invalidateQueries({ queryKey: ['fm-listings'] }); toast(editing ? 'Listing updated' : 'Your produce is now listed'); onClose() },
    onError: (e) => setErr(e.message),
  })
  return (
    <Modal onClose={onClose} label={editing ? 'Edit listing' : 'List produce'}>
      <h3 style={{ marginTop: 0 }}>{editing ? `Edit ${item.crop}` : 'List your produce'}</h3>
      <form className="form" onSubmit={(e) => { e.preventDefault(); setErr(''); mut.mutate() }}>
        <div className="two">
          <Field label="Crop"><input required list="fm-crops" minLength={2} value={f.crop} onChange={set('crop')} disabled={editing} /></Field>
          <Field label="Variety (optional)"><input value={f.variety} onChange={set('variety')} placeholder="e.g. Teja, BPT 5204" /></Field>
        </div>
        <datalist id="fm-crops">{CROP_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="two">
          <Field label="Quantity available"><input required type="number" min={1} value={f.quantity} onChange={set('quantity')} /></Field>
          <Field label="Unit"><select value={f.unit} onChange={set('unit')} disabled={editing}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
        </div>
        <div className="two">
          <Field label={`Asking price per ${f.unit} (₹)`}><input required type="number" min={1} value={f.price} onChange={set('price')} /></Field>
          <Field label={`Minimum order (${f.unit})`}><input required type="number" min={1} value={f.min_order} onChange={set('min_order')} /></Field>
        </div>
        <div className="two">
          <Field label="Grade"><select value={f.grade} onChange={set('grade')}>{GRADES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Ready from (optional)"><input type="date" value={f.available_from} onChange={set('available_from')} /></Field>
        </div>
        <div className="two">
          <Field label="District"><input required value={f.district} onChange={set('district')} disabled={editing} /></Field>
          <Field label="State"><input required value={f.state} onChange={set('state')} disabled={editing} /></Field>
        </div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.organic} onChange={(e) => setF({ ...f, organic: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--forest)' }} /> Organic produce</label>
        <Field label="Description"><textarea rows={3} maxLength={400} value={f.description} onChange={set('description')} placeholder="Quality, moisture, packing, how it was grown…" /></Field>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn block" disabled={mut.isPending}>{mut.isPending ? 'Saving…' : editing ? 'Save changes' : 'List produce'}</button>
      </form>
    </Modal>
  )
}

function OfferForm({ listing, profile, onClose, onNeedProfile }) {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [f, setF] = useState({ quantity: listing.min_order, price: listing.price, message: '' })
  const [err, setErr] = useState('')
  const total = (Number(f.quantity) || 0) * (Number(f.price) || 0)
  const mut = useMutation({
    mutationFn: () => call(`/market/listings/${listing.number}/offers`, { quantity: Number(f.quantity), price: Number(f.price), message: f.message }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['fm-sent'] }); toast('Offer sent. The farmer will reply soon.'); onClose() },
    onError: (e) => setErr(e.message),
  })
  if (!profile) {
    return (
      <Modal onClose={onClose} label="Buyer profile needed">
        <h3 style={{ marginTop: 0 }}>Register as a buyer first</h3>
        <p className="muted">Farmers want to know who they are selling to. Add your business details once, then make offers on any listing.</p>
        <button className="btn" onClick={onNeedProfile}>Create buyer profile</button>
      </Modal>
    )
  }
  return (
    <Modal onClose={onClose} label="Make an offer">
      <h3 style={{ marginTop: 0 }}>Make an offer</h3>
      <p className="muted" style={{ marginTop: -6 }}>{listing.crop}{listing.variety ? ` (${listing.variety})` : ''} · {listing.quantity} {listing.unit} available · asking {inr(listing.price)}/{listing.unit}</p>
      <form className="form" onSubmit={(e) => { e.preventDefault(); setErr(''); mut.mutate() }}>
        <div className="two">
          <Field label={`Quantity (${listing.unit})`}><input required type="number" min={listing.min_order} max={listing.quantity} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></Field>
          <Field label={`Your price per ${listing.unit} (₹)`}><input required type="number" min={1} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
        </div>
        <div className="notice info"><Icon name="info" size={18} />Offer total: <b>{inr(total)}</b>. Minimum order is {listing.min_order} {listing.unit}. Phone numbers are shared once the farmer accepts.</div>
        <Field label="Message (optional)"><textarea rows={3} maxLength={400} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Delivery place, payment terms, how often you buy…" /></Field>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn block" disabled={mut.isPending}>{mut.isPending ? 'Sending…' : 'Send offer'}</button>
      </form>
    </Modal>
  )
}

// ---------- tabs ----------
function Browse({ profile }) {
  const { user } = useApp()
  const [q, setQ] = useState('')
  const [state, setState] = useState('')
  const [crop, setCrop] = useState('')
  const [organic, setOrganic] = useState(false)
  const [sort, setSort] = useState('new')
  const [offer, setOffer] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const params = new URLSearchParams({ ...(q && { q }), ...(state && { state }), ...(crop && { crop }), ...(organic && { organic: 'true' }), sort }).toString()
  const { data: all = [] } = useQuery({ queryKey: ['fm-listings', ''], queryFn: () => call('/market/listings') })
  const { data: rows = [], isLoading } = useQuery({ queryKey: ['fm-listings', params], queryFn: () => call(`/market/listings?${params}`) })
  const crops = useMemo(() => [...new Set(all.map((l) => l.crop))].sort(), [all])
  const states = useMemo(() => [...new Set(all.map((l) => l.state))].sort(), [all])
  return (
    <>
      <div className="fm-filters">
        <label className="fm-search"><Icon name="search" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search crop, variety or place…" aria-label="Search produce" /></label>
        <select value={crop} onChange={(e) => setCrop(e.target.value)} aria-label="Crop"><option value="">All crops</option>{crops.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={state} onChange={(e) => setState(e.target.value)} aria-label="State"><option value="">All states</option>{states.map((c) => <option key={c}>{c}</option>)}</select>
        <button className={`chip ${organic ? 'on' : ''}`} onClick={() => setOrganic(!organic)} aria-pressed={organic}>Organic</button>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="new">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="qty">Largest quantity</option></select>
      </div>
      {isLoading ? <div className="fm-grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ minHeight: 280 }} />)}</div>
        : rows.length ? (
          <div className="fm-grid">
            {rows.map((l) => (
              <article key={l.number} className="card fm-card">
                <div className="fm-top"><h3>{l.crop}</h3><span className="badge">Grade {l.grade}</span>{l.organic && <span className="badge off">Organic</span>}</div>
                <div className="muted fm-var">{l.variety || 'Variety not stated'}</div>
                <div className="fm-price"><b>{inr(l.price)}</b><span>/{l.unit}</span></div>
                <dl>
                  <div><dt>Available</dt><dd>{l.quantity} {l.unit}</dd></div>
                  <div><dt>Minimum order</dt><dd>{l.min_order} {l.unit}</dd></div>
                  <div><dt>Location</dt><dd>{l.district}, {l.state}</dd></div>
                  <div><dt>Availability</dt><dd>{ready(l.available_from)}</dd></div>
                </dl>
                {l.description && <p className="muted fm-desc">{l.description}</p>}
                <div className="fm-foot"><span className="muted">Farmer: {l.farmer}</span>{l.mine ? <span className="badge">Your listing</span> : <button className="btn sm" onClick={() => setOffer(l)}>Make offer</button>}</div>
              </article>
            ))}
          </div>
        ) : <Empty icon="paddy" title="No produce found">Try a different crop or state, or <b>list your own harvest</b> from the Sell produce tab.</Empty>}
      {offer && <OfferForm listing={offer} profile={profile} onClose={() => setOffer(null)} onNeedProfile={() => { setOffer(null); setProfileOpen(true) }} />}
      {profileOpen && <ProfileForm profile={profile} onClose={() => setProfileOpen(false)} />}
    </>
  )
}

function Buyers({ profile }) {
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const { data: rows = [], isLoading } = useQuery({ queryKey: ['fm-buyers'], queryFn: () => call('/market/buyers') })
  const counts = useMemo(() => Object.fromEntries(BUYER_KEYS.map((k) => [k, rows.filter((b) => b.buyer_type === k).length])), [rows])
  const shown = rows.filter((b) => (!type || b.buyer_type === type) && (!q.trim() || `${b.business_name} ${b.district} ${b.state} ${b.buys.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase())))
  return (
    <>
      <div className="fm-types" role="tablist" aria-label="Buyer type">
        <button className={`fm-type ${!type ? 'on' : ''}`} onClick={() => setType('')}><Icon name="user" size={18} /><b>All buyers</b><small>{rows.length}</small></button>
        {BUYER_KEYS.map((k) => (
          <button key={k} className={`fm-type ${type === k ? 'on' : ''}`} onClick={() => setType(type === k ? '' : k)}><Icon name={BUYER_TYPES[k].icon} size={18} /><b>{BUYER_TYPES[k].label}</b><small>{counts[k]}</small></button>
        ))}
      </div>
      <div className="fm-filters"><label className="fm-search"><Icon name="search" size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyers, crops or places…" aria-label="Search buyers" /></label>
        <span className="adm-spacer" /><button className="btn ghost sm" onClick={() => setOpen(true)}>{profile ? 'Edit my buyer profile' : 'Register as a buyer'}</button></div>
      {isLoading ? <div className="fm-grid">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ minHeight: 200 }} />)}</div>
        : shown.length ? (
          <div className="fm-grid">
            {shown.map((b) => (
              <article key={b.business_name} className="card fm-buyer">
                <span className="fm-bic"><Icon name={BUYER_TYPES[b.buyer_type]?.icon || 'user'} size={22} /></span>
                <div className="fm-bmain">
                  <h3>{b.business_name}</h3>
                  <div className="fm-meta"><span className="badge">{BUYER_TYPES[b.buyer_type]?.short}</span><Verified ok={b.verified} /></div>
                  <div className="muted fm-loc"><Icon name="pin" size={13} /> {b.district}, {b.state}</div>
                  {b.buys.length > 0 && <div className="fm-buys">{b.buys.map((c) => <span key={c}>{c}</span>)}</div>}
                  {b.about && <p className="muted">{b.about}</p>}
                </div>
              </article>
            ))}
          </div>
        ) : <Empty icon="user" title="No buyers found">Try another buyer type or search.</Empty>}
      <p className="muted" style={{ fontSize: '.86rem', marginTop: 18 }}>To protect everyone, contact details are not listed. When you accept a buyer's offer, both sides see each other's phone number.</p>
      {open && <ProfileForm profile={profile} onClose={() => setOpen(false)} />}
    </>
  )
}

function Sell() {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [form, setForm] = useState(null) // null | 'new' | listing
  const [replies, setReplies] = useState({})
  const { data: mine = [], isLoading } = useQuery({ queryKey: ['fm-mine'], queryFn: () => call('/market/my-listings') })
  const { data: offers = [] } = useQuery({ queryKey: ['fm-received'], queryFn: () => call('/market/offers/received'), refetchInterval: 20000 })
  const refresh = () => { ['fm-mine', 'fm-received', 'fm-listings'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })) }
  const setStatus = useMutation({ mutationFn: ({ n, status }) => call(`/market/listings/${n}`, { status }, 'PATCH'), onSuccess: refresh, onError: (e) => toast(e.message) })
  const remove = useMutation({ mutationFn: (n) => call(`/market/listings/${n}`, undefined, 'DELETE'), onSuccess: () => { toast('Listing removed'); refresh() }, onError: (e) => toast(e.message) })
  const answer = useMutation({
    mutationFn: ({ n, action }) => call(`/market/offers/${n}`, { action, reply: replies[n] || '' }, 'PATCH'),
    onSuccess: (_, v) => { toast(v.action === 'accept' ? 'Offer accepted. The buyer\'s phone number is now visible.' : 'Offer declined'); refresh() },
    onError: (e) => toast(e.message),
  })
  const pending = offers.filter((o) => o.status === 'pending')
  return (
    <>
      <div className="fm-sec-h"><h2>Your listings</h2><button className="btn sm" onClick={() => setForm('new')}><Icon name="plus" size={16} /> List produce</button></div>
      {isLoading ? <div className="skeleton" style={{ minHeight: 120 }} /> : mine.length ? (
        <div className="fm-rows">
          {mine.map((l) => (
            <div key={l.number} className="card fm-row">
              <div className="fm-row-main"><b>{l.crop}</b>{l.variety && <span className="muted"> · {l.variety}</span>}<small className="muted">{l.number} · Grade {l.grade}{l.organic ? ' · Organic' : ''} · {l.district}</small></div>
              <div className="fm-row-n"><b>{l.quantity} {l.unit}</b><small className="muted">left</small></div>
              <div className="fm-row-n"><b>{inr(l.price)}</b><small className="muted">per {l.unit}</small></div>
              <span className={`badge ${l.status === 'active' ? '' : 'warn'}`}>{LISTING_STATUS[l.status]}</span>
              {l.open_offers > 0 && <span className="badge off">{l.open_offers} offer{l.open_offers > 1 ? 's' : ''}</span>}
              <div className="fm-acts">
                <button className="btn ghost sm" onClick={() => setForm(l)}>Edit</button>
                {l.status === 'active' ? <button className="btn ghost sm" onClick={() => setStatus.mutate({ n: l.number, status: 'paused' })}>Pause</button> : l.status === 'paused' ? <button className="btn ghost sm" onClick={() => setStatus.mutate({ n: l.number, status: 'active' })}>Resume</button> : null}
                {l.status !== 'sold' && <button className="btn ghost sm" onClick={() => setStatus.mutate({ n: l.number, status: 'sold' })}>Mark sold</button>}
                <button className="btn ghost sm" aria-label={`Remove ${l.crop}`} onClick={() => { if (confirm(`Remove your ${l.crop} listing? Pending offers will be declined.`)) remove.mutate(l.number) }}><Icon name="trash" size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty icon="paddy" title="You haven't listed any produce yet"><button className="btn" style={{ marginTop: 14 }} onClick={() => setForm('new')}>List your first harvest</button></Empty>}

      <div className="fm-sec-h" style={{ marginTop: 36 }}><h2>Offers received {pending.length > 0 && <span className="badge off">{pending.length} waiting</span>}</h2></div>
      {offers.length ? (
        <div className="fm-rows">
          {offers.map((o) => (
            <div key={o.number} className="card fm-offer">
              <div className="fm-offer-top">
                <div><b>{o.buyer.business_name}</b> <span className="badge">{BUYER_TYPES[o.buyer.buyer_type]?.short}</span> <Verified ok={o.buyer.verified} />
                  <small className="muted" style={{ display: 'block' }}>{o.buyer.district ? `${o.buyer.district}, ${o.buyer.state} · ` : ''}{ago(o.created_at)}</small></div>
                <span className={OFFER_BADGE[o.status]}>{OFFER_STATUS[o.status]}</span>
              </div>
              <p className="fm-deal"><b>{o.quantity} {o.unit}</b> of {o.crop}{o.variety ? ` (${o.variety})` : ''} at <b>{inr(o.price)}/{o.unit}</b> = <b>{inr(o.total)}</b>{o.price !== o.listing_price && <span className="muted"> (you asked {inr(o.listing_price)})</span>}</p>
              {o.message && <p className="muted fm-msg">“{o.message}”</p>}
              {o.reply && <p className="fm-msg">Your reply: “{o.reply}”</p>}
              {o.status === 'accepted' && <p className="notice info"><Icon name="check" size={18} />Call the buyer on <a href={`tel:${o.buyer_phone}`}><b>{o.buyer_phone}</b></a> to arrange pickup and payment.</p>}
              {o.status === 'pending' && (
                <div className="fm-reply">
                  <input placeholder="Reply to the buyer (optional)" maxLength={400} value={replies[o.number] || ''} onChange={(e) => setReplies({ ...replies, [o.number]: e.target.value })} aria-label="Reply" />
                  <button className="btn sm" disabled={answer.isPending} onClick={() => answer.mutate({ n: o.number, action: 'accept' })}>Accept</button>
                  <button className="btn ghost sm" disabled={answer.isPending} onClick={() => answer.mutate({ n: o.number, action: 'reject' })}>Decline</button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : <p className="muted">Offers from buyers will show up here.</p>}
      {form && <ListingForm item={form === 'new' ? null : form} onClose={() => setForm(null)} />}
    </>
  )
}

function MyOffers({ profile }) {
  const { toast } = useApp()
  const qc = useQueryClient()
  const [edit, setEdit] = useState(false)
  const { data: sent = [], isLoading } = useQuery({ queryKey: ['fm-sent'], queryFn: () => call('/market/offers/sent'), refetchInterval: 20000 })
  const withdraw = useMutation({ mutationFn: (n) => call(`/market/offers/${n}`, { action: 'withdraw' }, 'PATCH'), onSuccess: () => { toast('Offer withdrawn'); qc.invalidateQueries({ queryKey: ['fm-sent'] }) }, onError: (e) => toast(e.message) })
  return (
    <>
      <div className="card pad fm-profile">
        {profile ? (
          <>
            <span className="fm-bic"><Icon name={BUYER_TYPES[profile.buyer_type]?.icon || 'user'} size={22} /></span>
            <div style={{ flex: 1, minWidth: 200 }}><h3>{profile.business_name}</h3>
              <div className="fm-meta"><span className="badge">{BUYER_TYPES[profile.buyer_type]?.label}</span><Verified ok={profile.verified} /></div>
              <p className="muted" style={{ margin: '6px 0 0' }}>{profile.district}, {profile.state}{profile.buys.length ? ` · Buys ${profile.buys.join(', ')}` : ''}</p>
              {!profile.verified && <p className="muted" style={{ margin: '6px 0 0', fontSize: '.84rem' }}>Our team is checking your details. You can already make offers, and you'll appear in the buyer directory once verified.</p>}
            </div>
            <button className="btn ghost sm" onClick={() => setEdit(true)}>Edit profile</button>
          </>
        ) : (
          <>
            <span className="fm-bic"><Icon name="cart" size={22} /></span>
            <div style={{ flex: 1, minWidth: 200 }}><h3>Want to buy produce?</h3><p className="muted" style={{ margin: 0 }}>Register your business (wholesale, retail, hotel, processing or export) to make offers directly to farmers.</p></div>
            <button className="btn sm" onClick={() => setEdit(true)}>Register as a buyer</button>
          </>
        )}
      </div>
      <div className="fm-sec-h" style={{ marginTop: 30 }}><h2>Offers you sent</h2></div>
      {isLoading ? <div className="skeleton" style={{ minHeight: 100 }} /> : sent.length ? (
        <div className="fm-rows">
          {sent.map((o) => (
            <div key={o.number} className="card fm-offer">
              <div className="fm-offer-top"><div><b>{o.crop}</b>{o.variety && <span className="muted"> · {o.variety}</span>}<small className="muted" style={{ display: 'block' }}>{o.number} · Farmer {o.farmer} · {ago(o.created_at)}</small></div><span className={OFFER_BADGE[o.status]}>{OFFER_STATUS[o.status]}</span></div>
              <p className="fm-deal"><b>{o.quantity} {o.unit}</b> at <b>{inr(o.price)}/{o.unit}</b> = <b>{inr(o.total)}</b></p>
              {o.message && <p className="muted fm-msg">You wrote: “{o.message}”</p>}
              {o.reply && <p className="fm-msg">Farmer replied: “{o.reply}”</p>}
              {o.status === 'accepted' && <p className="notice info"><Icon name="check" size={18} />Accepted. Call the farmer on <a href={`tel:${o.farmer_phone}`}><b>{o.farmer_phone}</b></a> to arrange pickup and payment.</p>}
              {o.status === 'pending' && <button className="btn ghost sm" onClick={() => withdraw.mutate(o.number)} disabled={withdraw.isPending}>Withdraw offer</button>}
            </div>
          ))}
        </div>
      ) : <p className="muted">You haven't made any offers yet. Browse produce and tap <b>Make offer</b>.</p>}
      {edit && <ProfileForm profile={profile} onClose={() => setEdit(false)} />}
    </>
  )
}

const TABS = [['browse', 'Browse produce'], ['buyers', 'Buyers'], ['sell', 'Sell produce'], ['offers', 'My offers']]

export default function Market() {
  const [sp, setSp] = useSearchParams()
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'browse'
  const { data: profile = null } = useQuery({ queryKey: ['fm-profile'], queryFn: () => call('/market/buyer-profile') })
  useEffect(() => { document.title = 'Farm-to-Market – Lakshmi Agency' }, [])
  return (
    <div className="container section">
      <div className="fm-hero">
        <span className="eyebrow">Farm-to-Market</span>
        <h1>Sell your harvest directly</h1>
        <p className="muted">Connect with wholesale buyers, retailers, hotels and restaurants, food processors and exporters. List your produce, get offers, and agree a price without a middleman.</p>
        <div className="fm-types-mini">{BUYER_KEYS.map((k) => <span key={k}><Icon name={BUYER_TYPES[k].icon} size={14} /> {BUYER_TYPES[k].label}</span>)}</div>
      </div>
      <div className="fm-tabs" role="tablist" aria-label="Farm-to-Market sections">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setSp(k === 'browse' ? {} : { tab: k }, { replace: true })}>{l}</button>)}
      </div>
      {tab === 'browse' && <Browse profile={profile} />}
      {tab === 'buyers' && <Buyers profile={profile} />}
      {tab === 'sell' && <Sell />}
      {tab === 'offers' && <MyOffers profile={profile} />}
    </div>
  )
}
