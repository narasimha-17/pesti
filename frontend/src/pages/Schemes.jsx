// Government-supported distribution: horticulture programmes and subsidies, and accredited nurseries.
// The programmes come from the database, each with its official source; nothing here decides eligibility.
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { call } from '../lib/api'
import { STATES, SCHEME_CATEGORIES } from '../lib/states'
import { Empty, Skeletons } from '../components/ui'
import Icon from '../components/Icon'
import './store.css'

// Official nursery lists, kept by government bodies.
const OFFICIAL_LISTS = [
  ['All India', 'National Horticulture Board: find a star-rated nursery', 'https://nhb.gov.in/nursery/report/nurseryreport.aspx?&rep=1'],
  ['Gujarat', 'Directorate of Horticulture: list of nurseries', 'https://doh.gujarat.gov.in/Home/ListOfNurseries'],
  ['Uttar Pradesh', 'Horticulture Department: accredited private nurseries', 'https://uphorticulture.gov.in/en/page/list-of-accredited-private-nurseries'],
]
const day = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Schemes() {
  const [params, setParams] = useSearchParams()
  const state = params.get('state') || ''
  const [category, setCategory] = useState('')
  const set = (value) => setParams(value ? { state: value } : {}, { replace: true })
  const query = state ? `?state=${encodeURIComponent(state)}` : ''
  const schemes = useQuery({ queryKey: ['schemes', state], queryFn: () => call(`/schemes${query}`) })
  const nurseries = useQuery({ queryKey: ['scheme-nurseries', state], queryFn: () => call(`/schemes/nurseries${query}`) })
  useEffect(() => { document.title = 'Government horticulture schemes and subsidies | KrishMitra' }, [])
  const shown = (schemes.data || []).filter((s) => !category || s.category === category)
  const lists = OFFICIAL_LISTS.filter(([where]) => !state || where === 'All India' || where === state)

  return (
    <div className="sf container">
      <header className="sf-gov-head">
        <span className="sf-badge ok"><Icon name="shield" size={13} /> Government-supported distribution</span>
        <h1>Horticulture schemes, subsidies and accredited nurseries</h1>
        <p>Find programmes you may be able to apply for, and nurseries approved to supply planting material for them. The department decides who is eligible and pays any subsidy. KrishMitra does not.</p>
      </header>

      <section className="sf-card sf-finder" aria-label="Find programmes">
        <label>Your state
          <select value={state} onChange={(e) => set(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <div>
          <span>What do you need help with?</span>
          <div className="sf-tabs">{[['', 'Everything'], ...Object.entries(SCHEME_CATEGORIES)].map(([k, l]) => <button key={k || 'all'} aria-pressed={category === k} className={category === k ? 'on' : ''} onClick={() => setCategory(k)}>{l}</button>)}</div>
        </div>
      </section>

      <h2 className="sf-gov-title">Programmes you may be eligible for</h2>
      {schemes.isLoading && <Skeletons n={3} />}
      {schemes.error && <Empty icon="warn" title="Could not load the programmes">{schemes.error.message}</Empty>}
      {schemes.data && !shown.length && <Empty icon="search" title="No programme listed for this choice">Ask your district horticulture office, or choose “Everything”.</Empty>}
      <div className="sf-schemes">
        {shown.map((s) => (
          <article className="sf-card sf-scheme" key={s.id}>
            <p><span className={`sf-badge ${s.state ? 'gold' : 'ok'}`}>{s.state || 'All India'}</span><span className="sf-badge">{SCHEME_CATEGORIES[s.category]}</span></p>
            <h3>{s.title}</h3>
            <p className="sf-muted">{s.department}</p>
            <dl>
              <div><dt>Support</dt><dd>{s.benefit}</dd></div>
              {s.eligibility && <div><dt>Who can apply</dt><dd>{s.eligibility}</dd></div>}
              {s.how_to_apply && <div><dt>How to apply</dt><dd>{s.how_to_apply}</dd></div>}
            </dl>
            <a className="sf-btn line" href={s.source_url} target="_blank" rel="noopener noreferrer"><Icon name="book" size={16} /> {s.source_label}</a>
            <p className="sf-checked">Checked against the source on {day(s.checked_on)}. Rates and rules change, so confirm before you spend.</p>
          </article>
        ))}
      </div>

      <h2 className="sf-gov-title">Accredited nurseries on KrishMitra</h2>
      <p className="sf-muted">A nursery appears here only after our admin has checked its government accreditation document. Being listed does not mean its prices are subsidised. For planting under MIDH, the 2025 guidelines require National Horticulture Board accreditation, so check the authority shown.</p>
      {nurseries.isLoading && <Skeletons n={2} />}
      {nurseries.error && <Empty icon="warn" title="Could not load nurseries">{nurseries.error.message}</Empty>}
      {nurseries.data?.length === 0 && <div className="sf-card sf-gov-none"><Icon name="sprout" size={26} /><p>No accredited nursery {state ? `in ${state} ` : ''}has joined KrishMitra yet. Use the official lists below.</p></div>}
      <div className="sf-dir">
        {nurseries.data?.map((n) => (
          <Link key={n.slug} to={`/store/${n.slug}`} className="sf-card sf-gov-nursery">
            <span className="sf-badge ok"><Icon name="shield" size={13} /> Government accredited</span>
            <h3>{n.name}</h3>
            <p className="sf-muted">{n.district}, {n.state}</p>
            <p className="sf-muted">{n.accreditation.authority} · Ref. {n.accreditation.ref}{n.accreditation.valid_until && ` · valid until ${day(n.accreditation.valid_until)}`}</p>
            <span className="sf-go">{n.plants} plant listing{n.plants === 1 ? '' : 's'} <Icon name="arrow" size={15} /></span>
          </Link>
        ))}
      </div>

      <h2 className="sf-gov-title">Official nursery lists</h2>
      <div className="sf-card sf-lists">
        {lists.map(([where, label, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"><span className="sf-badge">{where}</span>{label}<Icon name="arrow" size={15} /></a>)}
      </div>

      <section className="sf-card sf-steps">
        <h2>Before you apply</h2>
        <ol>
          <li>Ask your district horticulture office whether the programme is open this year and what papers it needs.</li>
          <li>Do not buy plants or start work until you know the approval steps.</li>
          <li>Confirm the nursery’s accreditation on an official list, even if it is shown here.</li>
          <li>Never pay anyone who promises to get a subsidy approved for you.</li>
        </ol>
      </section>
    </div>
  )
}
