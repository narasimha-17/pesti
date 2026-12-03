// The customer's bulk enquiries (with the supplier's quotations) and complaints.
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call, inr } from '../lib/api'
import { useApp } from '../lib/store'
import { Empty } from '../components/ui'

const LABEL = { open: 'Waiting for quotation', quoted: 'Quotation received', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled', resolved: 'Resolved' }
const BADGE = { open: 'badge warn', quoted: 'badge', accepted: 'badge', declined: 'badge red', cancelled: 'badge red', resolved: 'badge' }

export default function Requests() {
  const { toast } = useApp()
  const qc = useQueryClient()
  useEffect(() => { document.title = 'My requests – KrishMitra' }, [])
  const enquiries = useQuery({ queryKey: ['my-enquiries'], queryFn: () => call('/enquiries') })
  const complaints = useQuery({ queryKey: ['my-complaints'], queryFn: () => call('/complaints') })
  const act = useMutation({
    mutationFn: ({ number, action }) => call(`/enquiries/${number}`, { action }, 'PATCH'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-enquiries'] }),
    onError: (e) => toast(e.message),
  })
  const go = (number, action) => act.mutate({ number, action })
  return (
    <div className="container pad">
      <h1>My requests</h1>
      <h2>Bulk enquiries</h2>
      {enquiries.isLoading && <div className="skeleton" style={{ minHeight: 120 }} />}
      {enquiries.error && <div className="err">{enquiries.error.message}</div>}
      {enquiries.data?.length === 0 && <Empty icon="box" title="No enquiries yet"><Link to="/stores">Browse supplier stores</Link></Empty>}
      <div className="ord-list">
        {enquiries.data?.map((e) => (
          <article className="card pad ord" key={e.number}>
            <div className="ord-top"><div><b>{e.store_name}</b><small>{e.number} · {e.date} · to {e.location} {e.pincode}</small></div><span className={BADGE[e.status]}>{e.expired ? 'Quotation expired' : LABEL[e.status]}</span>{e.quote_amount ? <strong>{inr(e.quote_amount)}</strong> : null}</div>
            <ul>{e.items.map((i, n) => <li key={n}><span>{i.name} <small>· {i.pack}</small></span><span>× {i.qty}</span></li>)}</ul>
            {(e.quote_note || e.valid_until) && <p className="muted">{e.quote_note}{e.valid_until && ` Valid until ${e.valid_until}.`}</p>}
            {e.status === 'accepted' && <p className="muted">The supplier will contact you on {e.phone} to arrange payment and delivery.</p>}
            <div className="ord-act">
              {e.status === 'quoted' && !e.expired && <button className="btn sm" disabled={act.isPending} onClick={() => go(e.number, 'accept')}>Accept quotation</button>}
              {e.status === 'quoted' && <button className="btn ghost sm" disabled={act.isPending} onClick={() => go(e.number, 'decline')}>Decline</button>}
              {e.status === 'open' && <button className="btn ghost sm" disabled={act.isPending} onClick={() => go(e.number, 'cancel')}>Cancel enquiry</button>}
              <Link className="btn ghost sm" to={`/store/${e.store}`}>Visit store</Link>
            </div>
          </article>
        ))}
      </div>

      <h2>Complaints</h2>
      {complaints.data?.length === 0 && <p className="muted">You have not raised any complaints.</p>}
      <div className="ord-list">
        {complaints.data?.map((c) => (
          <article className="card pad ord" key={c.id}>
            <div className="ord-top"><div><b>{c.subject}</b><small>{c.store_name} · {c.date}</small></div><span className={BADGE[c.status]}>{c.status === 'open' ? 'Open' : 'Resolved'}</span></div>
            <p>{c.message}</p>
            {c.reply && <p className="muted"><b>Our reply:</b> {c.reply}</p>}
          </article>
        ))}
      </div>
    </div>
  )
}
