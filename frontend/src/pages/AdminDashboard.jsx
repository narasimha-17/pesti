import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import Icon from '../components/Icon'

const RANGES = [['month', 'This month'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days']]
const compact = (n) => (n >= 100000 ? `₹${+(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${+(n / 1000).toFixed(1)}k` : `₹${n}`)
const niceMax = (v) => {
  if (v <= 0) return 1000
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}
const day = (iso, long) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' })

// Change vs the previous period. Arrow + sign + number, so direction never relies on colour alone.
function Delta({ v }) {
  if (v == null) return <span className="dl flat">No earlier data</span>
  const up = v >= 0
  return <span className={`dl ${up ? 'up' : 'down'}`}><Icon name="arrow" size={12} style={{ transform: up ? 'rotate(-45deg)' : 'rotate(45deg)' }} />{up ? '+' : ''}{v}%</span>
}

function Kpi({ label, value, change, to, hero }) {
  return (
    <div className={`kpi ${hero ? 'hero' : ''}`}>
      <div className="kpi-top"><span>{label}</span><Link to={to} className="kpi-go" aria-label={`Open ${label}`}><Icon name="arrow" size={15} style={{ transform: 'rotate(-45deg)' }} /></Link></div>
      <b>{value}</b>
      <div className="kpi-foot"><Delta v={change} /><small>vs previous period</small></div>
    </div>
  )
}

// Daily revenue columns. Hover or focus a column for the exact figure; "table" gives the same data as text.
function RevenueChart({ daily }) {
  const [hi, setHi] = useState(null)
  const [table, setTable] = useState(false)
  const max = niceMax(Math.max(...daily.map((d) => d.revenue), 0))
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => max * f)
  const step = Math.ceil(daily.length / 8)
  const h = hi == null ? null : daily[hi]
  if (table) {
    return (
      <div className="table-wrap" style={{ maxHeight: 280, overflow: 'auto' }}>
        <table><thead><tr><th>Date</th><th>Orders</th><th>Revenue</th></tr></thead><tbody>
          {daily.map((d) => <tr key={d.date}><td>{day(d.date, true)}</td><td>{d.orders}</td><td>{inr(d.revenue)}</td></tr>)}
        </tbody></table>
        <button className="link-btn" style={{ marginTop: 10 }} onClick={() => setTable(false)}>Show chart</button>
      </div>
    )
  }
  return (
    <>
      <div className="rc" role="group" aria-label="Revenue by day">
        <div className="rc-y" aria-hidden="true">{ticks.map((t) => <span key={t}>{compact(t)}</span>)}</div>
        <div className="rc-plot" onMouseLeave={() => setHi(null)}>
          <div className="rc-grid" aria-hidden="true">{ticks.map((t) => <i key={t} />)}</div>
          <div className="rc-bars">
            {daily.map((d, i) => (
              <button key={d.date} className={`rc-col ${hi === i ? 'on' : ''}`} onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onBlur={() => setHi(null)} aria-label={`${day(d.date, true)}: ${inr(d.revenue)} from ${d.orders} orders`}>
                <span style={{ height: `${(d.revenue / max) * 100}%` }} />
              </button>
            ))}
          </div>
          {h && (
            <div className="rc-tip" style={{ left: `${((hi + 0.5) / daily.length) * 100}%` }} role="status">
              <b>{day(h.date, true)}</b>{inr(h.revenue)}<small>{h.orders} order{h.orders === 1 ? '' : 's'}</small>
            </div>
          )}
        </div>
        <div className="rc-x" aria-hidden="true">{daily.map((d, i) => <span key={d.date}>{i % step === 0 ? day(d.date) : ''}</span>)}</div>
      </div>
      <button className="link-btn rc-alt" onClick={() => setTable(true)}>View as table</button>
    </>
  )
}

// Part-to-whole, compared across parts -> ranked bars (one hue), tail folded into "Other".
function CategoryBars({ cats }) {
  if (!cats.length) return <p className="muted">No sales in this period yet.</p>
  const top = cats.slice(0, 6)
  const rest = cats.slice(6)
  const rows = rest.length ? [...top, { name: 'Other', amount: rest.reduce((s, c) => s + c.amount, 0), share: +rest.reduce((s, c) => s + c.share, 0).toFixed(1) }] : top
  const max = Math.max(...rows.map((r) => r.amount))
  return (
    <ul className="cat">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="cat-top"><span>{r.name}</span><b>{inr(r.amount)} <small>{r.share}%</small></b></div>
          <div className="cat-bar" role="img" aria-label={`${r.name}: ${r.share}% of sales`}><i style={{ width: `${(r.amount / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default function AdminDashboard() {
  const { user } = useApp()
  const [range, setRange] = useState('month')
  const { data: s, isLoading, isError, refetch } = useQuery({ queryKey: ['admin-stats', range], queryFn: () => call(`/admin/stats?range=${range}`), refetchInterval: 30000 })
  const first = (user?.name || 'there').split(' ')[0]

  return (
    <div className="dash">
      <div className="adm-title">
        <div><h1>Hello, {first}</h1><p className="muted">Here is what is happening in your store.</p></div>
        <label className="adm-select"><span className="sr">Period</span>
          <select value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
      </div>

      {isError && <div className="notice"><Icon name="info" size={18} /><div>Could not load the dashboard. <button className="link-btn" onClick={() => refetch()}>Try again</button></div></div>}
      {isLoading && <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="kpi skeleton" style={{ minHeight: 150 }} />)}</div>}

      {s && <>
        <div className="kpis">
          <Kpi hero label="Total revenue" value={inr(s.revenue.value)} change={s.revenue.change} to="/admin/orders" />
          <Kpi label="Total orders" value={s.orders.value} change={s.orders.change} to="/admin/orders" />
          <Kpi label="New customers" value={s.new_customers.value} change={s.new_customers.change} to="/admin/users" />
          <Kpi label="Avg. order value" value={inr(s.avg_order.value)} change={s.avg_order.change} to="/admin/orders" />
        </div>

        <section className="adm-card">
          <div className="adm-card-h"><h2>Revenue</h2><small className="muted">{RANGES.find((r) => r[0] === range)[1]} · cancelled orders excluded</small></div>
          <RevenueChart daily={s.daily} />
        </section>

        <div className="dash-bottom">
          <div className="dash-actions">
            <Link to="/admin/orders?status=placed" className="act">
              <span className="act-ic"><Icon name="check" size={18} /></span>
              <b>{s.status_counts.placed}<small> orders</small></b>
              <p>{s.status_counts.placed ? <><em>Awaiting</em> your confirmation</> : 'Nothing waiting for confirmation'}</p>
            </Link>
            <Link to="/admin/visits" className="act">
              <span className="act-ic"><Icon name="pin" size={18} /></span>
              <b>{s.visits_new}<small> farm visits</small></b>
              <p>{s.visits_new ? <><em>New requests</em> waiting for a reply</> : 'No new visit requests'}</p>
            </Link>
            <Link to="/admin/inventory" className="act">
              <span className="act-ic"><Icon name="flask" size={18} /></span>
              <b>{s.low_stock}<small> low-stock packs</small></b>
              <p>{s.low_stock ? <><em>Under 25 units</em> in stock</> : 'Stock levels look healthy'}</p>
            </Link>
            <Link to="/admin/feedback" className="act">
              <span className="act-ic"><Icon name="star" size={18} fill /></span>
              <b>{s.rating.avg ?? '—'}<small>{s.rating.avg ? ' / 5 rating' : ' rating'}</small></b>
              <p>{s.rating.count ? `From ${s.rating.count} customer review${s.rating.count === 1 ? '' : 's'}` : 'No reviews yet'}</p>
            </Link>
          </div>
          <section className="adm-card">
            <div className="adm-card-h"><h2>Sales by category</h2><small className="muted">{RANGES.find((r) => r[0] === range)[1]}</small></div>
            <CategoryBars cats={s.categories} />
          </section>
        </div>
      </>}
    </div>
  )
}
