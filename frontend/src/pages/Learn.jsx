import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { GUIDES, TOPICS, bySlug } from '../data/learn'
import Icon from '../components/Icon'

const topicName = Object.fromEntries(TOPICS)
const FEATURED = 'safe-spraying'

function Cover({ g, className = '' }) {
  return <span className={`ln-cover ${className}`} style={{ '--bg': `url(${g.cover})` }} aria-hidden="true" />
}

function Card({ g, i = 0 }) {
  return (
    <Link to={`/learn/${g.slug}`} className="ln-card" style={{ '--d': `${Math.min(i, 8) * 0.05}s` }}>
      <span className="ln-thumb">
        <Cover g={g} />
        <span className="ln-kind">{g.kind}</span>
        <span className="ln-ic"><Icon name={g.icon} size={20} /></span>
      </span>
      <span className="ln-body">
        <span className="ln-meta"><Icon name="clock" size={14} /> {g.mins} min read</span>
        <h3>{g.title}</h3>
        <p>{g.summary}</p>
        <span className="ln-more">Read guide <Icon name="arrow" size={15} /></span>
      </span>
    </Link>
  )
}

export default function Learn() {
  const [sp, setSp] = useSearchParams()
  const topic = TOPICS.some(([k]) => k === sp.get('topic')) ? sp.get('topic') : 'all'
  const q = sp.get('q') || ''
  const set = (patch) => {
    const next = new URLSearchParams(sp)
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    setSp(next, { replace: true })
  }

  const counts = useMemo(() => Object.fromEntries(TOPICS.map(([k]) => [k, k === 'all' ? GUIDES.length : GUIDES.filter((g) => g.topic === k).length])), [])
  const list = GUIDES.filter((g) => (topic === 'all' || g.topic === topic) && (!q.trim() || `${g.title} ${g.summary} ${g.kind} ${g.sections.map((s) => s.h).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase())))
  const featured = topic === 'all' && !q.trim() ? bySlug(FEATURED) : null
  const rest = featured ? list.filter((g) => g.slug !== featured.slug) : list

  return (
    <div className="ln">
      <section className="ln-hero">
        <div className="container ln-hero-in">
          <div className="ln-hero-tx">
            <span className="ln-eyebrow"><Icon name="book" size={15} /> Farmer education</span>
            <h1>Learn before you <em>spray</em>, sow or spend.</h1>
            <p>Plain-language crop, pest and safety guides written for the field. Short reads, clear steps and links to the right inputs.</p>
            <label className="ln-search"><Icon name="search" size={19} /><input value={q} onChange={(e) => set({ q: e.target.value })} placeholder="Search guides: whitefly, paddy, soil test…" aria-label="Search guides" />{q && <button type="button" onClick={() => set({ q: '' })} aria-label="Clear search"><Icon name="x" size={16} /></button>}</label>
            <div className="ln-stats"><span><b>{GUIDES.length}</b> guides</span><span><b>{new Set(GUIDES.map((g) => g.topic)).size}</b> topics</span><span><b>~5</b> min each</span></div>
          </div>
          <div className="ln-collage" aria-hidden="true">
            <i style={{ '--bg': 'url(/img/crops/paddy.jpg)' }} /><i style={{ '--bg': 'url(/img/crops/cotton.jpg)' }} /><i style={{ '--bg': 'url(/img/crops/tomato.jpg)' }} />
            <span className="ln-bubble b1"><Icon name="leaf" size={20} /></span><span className="ln-bubble b2"><Icon name="drop" size={20} /></span>
          </div>
        </div>
      </section>

      <div className="container ln-main">
        <div className="ln-tabs" role="tablist" aria-label="Topics">
          {TOPICS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={topic === k} className={topic === k ? 'on' : ''} onClick={() => set({ topic: k === 'all' ? '' : k })}>{label}<small>{counts[k]}</small></button>
          ))}
        </div>

        {featured && (
          <Link to={`/learn/${featured.slug}`} className="ln-feat">
            <Cover g={featured} />
            <span className="ln-feat-in">
              <span className="ln-chip"><Icon name="sparkle" size={14} /> Start here</span>
              <h2>{featured.title}</h2>
              <p>{featured.summary}</p>
              <span className="ln-meta"><Icon name="clock" size={14} /> {featured.mins} min read · {featured.kind}</span>
              <span className="ln-go">Read the guide <Icon name="arrow" size={16} /></span>
            </span>
          </Link>
        )}

        {rest.length > 0 ? (
          <div className="ln-grid">{rest.map((g, i) => <Card key={g.slug} g={g} i={i} />)}</div>
        ) : !featured && (
          <div className="ln-empty"><Icon name="search" size={30} /><b>No guides match “{q}”.</b><span>Try a crop name or a topic like “soil”.</span><button className="btn sm" onClick={() => set({ q: '', topic: '' })}>Show all guides</button></div>
        )}

        <div className="ln-note"><Icon name="info" size={20} /><p><b>General information only.</b> Always follow the product label and the advice of your local agriculture department or Krishi Vigyan Kendra.</p></div>
      </div>
    </div>
  )
}

const Section = ({ s }) => (
  <section id={s.h.toLowerCase().replace(/[^a-z0-9]+/g, '-')} className="ln-sec">
    <h2>{s.h}</h2>
    {s.p && <p>{s.p}</p>}
    {s.list && <ul className="ln-list">{s.list.map((x) => <li key={x}><span><Icon name="check" size={14} /></span>{x}</li>)}</ul>}
    {s.steps && <ol className="ln-steps">{s.steps.map(([t, d], i) => <li key={t}><span className="n">{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}</ol>}
    {s.note && <div className={`ln-callout ${s.note.kind}`}><Icon name={s.note.kind === 'warn' ? 'warn' : 'sparkle'} size={20} /><p><b>{s.note.kind === 'warn' ? 'Safety first' : 'Good to know'}</b>{s.note.text}</p></div>}
  </section>
)

export function LearnArticle() {
  const { slug } = useParams()
  const g = bySlug(slug)
  if (!g) {
    return <div className="container section"><div className="ln-empty"><Icon name="book" size={30} /><b>We could not find that guide.</b><Link className="btn sm" to="/learn">Back to all guides</Link></div></div>
  }
  const related = [...GUIDES.filter((x) => x.slug !== g.slug && x.topic === g.topic), ...GUIDES.filter((x) => x.slug !== g.slug && x.topic !== g.topic)].slice(0, 3)
  const id = (h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  return (
    <article className="ln">
      <header className="ln-ahead" style={{ '--bg': `url(${g.cover})` }}>
        <div className="container">
          <nav className="ln-crumbs" aria-label="Breadcrumb"><Link to="/learn">Learn</Link><Icon name="chevron" size={14} style={{ transform: 'rotate(-90deg)' }} /><Link to={`/learn?topic=${g.topic}`}>{topicName[g.topic]}</Link></nav>
          <span className="ln-chip"><Icon name={g.icon} size={14} /> {g.kind}</span>
          <h1>{g.title}</h1>
          <p>{g.summary}</p>
          <span className="ln-meta light"><Icon name="clock" size={15} /> {g.mins} min read</span>
        </div>
      </header>

      <div className="container ln-art">
        <div className="ln-text">{g.sections.map((s) => <Section key={s.h} s={s} />)}
          <div className="ln-note"><Icon name="info" size={20} /><p><b>General information only.</b> Always follow the product label and local recommendations.</p></div>
        </div>
        <aside className="ln-side">
          <div className="ln-box">
            <span className="ln-box-t">On this page</span>
            <nav>{g.sections.map((s) => <a key={s.h} href={`#${id(s.h)}`} onClick={(e) => { e.preventDefault(); document.getElementById(id(s.h))?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{s.h}</a>)}</nav>
          </div>
          <div className="ln-box shop">
            <span className="ln-box-t">Shop related inputs</span>
            {g.shop.map(([label, to]) => <Link key={to} to={to}>{label}<Icon name="arrow" size={15} /></Link>)}
          </div>
        </aside>
      </div>

      <section className="container ln-more-sec">
        <div className="ln-more-head"><h2>Keep reading</h2><Link to="/learn" className="link-arrow">All guides <Icon name="arrow" size={16} /></Link></div>
        <div className="ln-grid">{related.map((x, i) => <Card key={x.slug} g={x} i={i} />)}</div>
      </section>
    </article>
  )
}
