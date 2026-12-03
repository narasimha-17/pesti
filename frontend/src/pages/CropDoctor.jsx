import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { MicIcon, useVoice } from '../lib/voice.jsx'
import { ProductCard } from '../components/ui'
import Icon from '../components/Icon'
import { crops } from '../data/mock'
import { VisitRequestForm } from './CropAssistant'
import './ai.css'

const MAX = 3
const KIND = { pest: 'Pest', disease: 'Disease', weed: 'Weed', nutrient_deficiency: 'Nutrient deficiency', weather_or_water_stress: 'Weather or water stress', healthy: 'Healthy', unknown: 'Not clear' }

// Phone photos are 3-8 MB; shrink to 1280px JPEG before upload so it works on slow village data and stays under the API limit.
function shrink(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.85)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not a photo we can read. Please use JPEG or PNG.')) }
    img.src = url
  })
}

const List = ({ title, icon, items, tone }) => items?.length > 0 && (
  <section className={`cdoc-card ${tone || ''}`}>
    <h3><Icon name={icon} size={18} /> {title}</h3>
    <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
  </section>
)

function Result({ r, onAnswer, onVisit }) {
  const tone = r.severity === 'severe' ? 'bad' : r.severity === 'moderate' ? 'warn' : 'ok'
  return (
    <div className="cdoc-result">
      <div className={`cdoc-verdict ${r.status === 'uncertain' || r.status === 'not_a_crop' ? 'warn' : tone}`}>
        <div className="cdoc-tags">
          {r.kind && r.status !== 'not_a_crop' && <span>{KIND[r.kind]}</span>}
          {r.crop && <span>{r.crop}</span>}
          {r.status !== 'not_a_crop' && <span>Confidence: {r.confidence}</span>}
          {r.severity !== 'none' && <span>Severity: {r.severity}</span>}
        </div>
        <h2>{r.status === 'healthy' ? 'Your crop looks healthy' : r.status === 'not_a_crop' ? 'We could not see a crop' : r.problem || 'Not sure yet'}</h2>
        <p>{r.summary}</p>
      </div>

      {r.questions?.length > 0 && (
        <section className="cdoc-card ask">
          <h3><Icon name="info" size={18} /> Tell us more for a better answer</h3>
          <ul>{r.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
          <button className="cdoc-btn ghost" onClick={onAnswer}>Add details and check again</button>
        </section>
      )}
      <div className="cdoc-cols">
        <List title="Do this first" icon="check" items={r.do_now} tone="primary" />
        <List title="Why it may be happening" icon="search" items={r.likely_causes} />
        <List title="Natural and low-chemical steps" icon="sprout" items={r.organic_ipm} />
        <List title="Prevent it next time" icon="shield" items={r.prevention} />
      </div>

      {r.chemical_options?.length > 0 && (
        <section className="cdoc-card chem">
          <h3><Icon name="spray" size={18} /> If spraying is needed</h3>
          <ul>{r.chemical_options.map((c, i) => <li key={i}><b>{c.active_ingredient}</b>: {c.why}</li>)}</ul>
          <p className="cdoc-safe"><Icon name="glove" size={16} /> Use only the dose on the product label. Wear gloves and a mask, spray in calm morning or evening, and keep the waiting period before harvest. Ask your agriculture officer if unsure.</p>
        </section>
      )}

      {r.see_expert && (
        <section className="cdoc-card expert">
          <div><h3><Icon name="phone" size={18} /> Get an expert to look at it</h3><p>{r.expert_reason || 'This needs a person to see the field.'}</p></div>
          <button className="cdoc-btn" onClick={onVisit}>Request a farm visit</button>
        </section>
      )}

      {r.products?.length > 0 && (
        <section className="cdoc-prods">
          <h3>Products from our store that may help</h3>
          <p className="muted">Picked from our catalogue for this crop and problem. Check the label before you buy or use.</p>
          <div className="grid g-prod">{r.products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
      <p className="cdoc-fine">AI guidance is educational, can be wrong, and is not a prescription. Confirm with your local agriculture officer or Krishi Vigyan Kendra before treating.</p>
    </div>
  )
}

const SYMPTOMS = ['Yellow leaves', 'Spots on leaves', 'Curling leaves', 'Wilting', 'Holes or chewed leaves', 'White powder', 'Insects visible', 'Sticky leaves', 'Fruit damage', 'Stunted growth']
const STAGES = ['Looking at your photos…', 'Comparing with common crop problems…', 'Preparing your action plan…']

const CameraIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
const ImageIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 9" /></svg>

const HOW = [['Photo', 'Snap the affected leaf or plant'], ['AI checks', 'Compares it with common crop problems'], ['Your plan', 'What to do first, and what to buy']]

export default function CropDoctor() {
  const { lang, toast } = useApp()
  const { data: status } = useQuery({ queryKey: ['ai-status'], queryFn: api.aiStatus, staleTime: 5 * 60 * 1000 })
  const [files, setFiles] = useState([]) // [{blob, url}]
  const [crop, setCrop] = useState('')
  const [syms, setSyms] = useState([])
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [visit, setVisit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState(0)
  const camera = useRef(null)
  const gallery = useRef(null)
  const top = useRef(null)
  const voice = useVoice(lang, (t) => setNote((x) => (x ? `${x} ${t}` : t)))
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (list) => {
    setErr('')
    setBusy(true)
    try {
      const room = MAX - files.length
      const made = []
      for (const f of Array.from(list).slice(0, room)) { const blob = await shrink(f); made.push({ blob, url: URL.createObjectURL(blob) }) }
      setFiles((x) => [...x, ...made])
      if (list.length > room) toast(`Only ${MAX} photos can be checked at once`)
    } catch (e) { setErr(e.message) } finally { setBusy(false); [camera, gallery].forEach((r) => { if (r.current) r.current.value = '' }) }
  }
  const remove = (i) => { URL.revokeObjectURL(files[i].url); setFiles(files.filter((_, j) => j !== i)) }
  const toggle = (x) => setSyms((v) => (v.includes(x) ? v.filter((y) => y !== x) : [...v, x]))
  const fullNote = [syms.length ? `Symptoms I see: ${syms.join(', ')}.` : '', note.trim()].filter(Boolean).join(' ')

  const mut = useMutation({
    mutationFn: () => {
      const f = new FormData()
      files.forEach((x, i) => f.append('images', x.blob, `photo${i}.jpg`))
      f.append('crop', crop); f.append('note', fullNote); f.append('lang', lang)
      return api.aiDiagnose(f)
    },
    onSuccess: () => setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60),
    onError: (e) => setErr(e.message),
  })
  useEffect(() => {
    if (!mut.isPending) { setStage(0); return undefined }
    const t = setInterval(() => setStage((n) => Math.min(n + 1, STAGES.length - 1)), 5000)
    return () => clearInterval(t)
  }, [mut.isPending])
  const run = (e) => { e.preventDefault(); setErr(''); mut.mutate() }
  const again = () => { mut.reset(); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const ready = (files.length > 0 || fullNote.length > 3) && !busy
  const pickers = (
    <>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => add(e.target.files)} />
      <input ref={gallery} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
    </>
  )

  return (
    <div className="cdoc">
      <section className="cdoc-hero">
        <div className="container cdoc-hero-in">
          <div>
            <span className="ai-badge"><Icon name="sparkle" size={14} /> AI Crop Doctor</span>
            <h1>Show us the problem. We will tell you what it is.</h1>
            <p>Take a clear photo of the affected leaf, fruit or plant. The AI explains the likely cause and what to do first, in your language.</p>
          </div>
          <ol className="cdoc-how" aria-label="How it works">
            {HOW.map(([t, d], i) => <li key={t}><i>{i + 1}</i><div><b>{t}</b><small>{d}</small></div></li>)}
          </ol>
        </div>
      </section>

      <div className="container cdoc-body">
        {status && !status.enabled && (
          <div className="cdoc-offline"><Icon name="warn" size={18} /><div><b>AI is not switched on for this store yet.</b> Photo diagnosis needs it. You can still use the <Link to="/crop-assistant">step-by-step Crop Health guide</Link>.</div></div>
        )}

        <form className="cdoc-panel" onSubmit={run}>
          <div className="cdoc-col">
            <h3><i>1</i> Add photos <small>up to {MAX}</small></h3>
            <div className={`cdoc-zone ${files.length ? 'has' : ''} ${mut.isPending ? 'scan' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files) }}>
              {files.length === 0 ? (
                <div className="cdoc-empty">
                  <span className="cdoc-leafring"><Icon name="leaf" size={34} /></span>
                  <b>{busy ? 'Preparing your photo…' : 'Add a clear photo of the problem'}</b>
                  <small>or drag and drop it here</small>
                  <div className="cdoc-pick">
                    <button type="button" className="cdoc-btn" onClick={() => camera.current?.click()} disabled={busy}><CameraIcon /> Take photo</button>
                    <button type="button" className="cdoc-btn ghost" onClick={() => gallery.current?.click()} disabled={busy}><ImageIcon /> From gallery</button>
                  </div>
                </div>
              ) : (
                <div className="cdoc-thumbs">
                  {files.map((f, i) => (
                    <div className="cdoc-thumb" key={f.url}><img src={f.url} alt={`Photo ${i + 1}`} />{mut.isPending && <i className="cdoc-sweep" />}<button type="button" onClick={() => remove(i)} aria-label={`Remove photo ${i + 1}`} disabled={mut.isPending}><Icon name="x" size={14} /></button></div>
                  ))}
                  {files.length < MAX && (
                    <div className="cdoc-more">
                      <button type="button" onClick={() => camera.current?.click()} disabled={busy}><CameraIcon /><span>Camera</span></button>
                      <button type="button" onClick={() => gallery.current?.click()} disabled={busy}><ImageIcon /><span>Gallery</span></button>
                    </div>
                  )}
                </div>
              )}
              {pickers}
            </div>
            <ul className="cdoc-tips">
              <li><Icon name="bolt" size={15} /> Use daylight, hold steady</li>
              <li><Icon name="eye" size={15} /> One close-up of the damage</li>
              <li><Icon name="sprout" size={15} /> One of the whole plant</li>
            </ul>
          </div>

          <div className="cdoc-col">
            <h3><i>2</i> Tell us about it <small>optional, but it helps</small></h3>
            <div className="cdoc-label">Which crop?</div>
            <div className="cdoc-chips" role="group" aria-label="Crop">
              {crops.slice(0, 8).map((c) => <button type="button" key={c.slug} className={crop === c.name ? 'on' : ''} aria-pressed={crop === c.name} onClick={() => setCrop(crop === c.name ? '' : c.name)}><Icon name={c.icon} size={16} />{c.name}</button>)}
            </div>
            <input className="cdoc-input" list="cdoc-crops" value={crop} onChange={(e) => setCrop(e.target.value)} placeholder="Or type another crop" maxLength={60} aria-label="Crop name" />
            <datalist id="cdoc-crops">{crops.map((c) => <option key={c.slug} value={c.name} />)}</datalist>

            <div className="cdoc-label">What do you see?</div>
            <div className="cdoc-chips" role="group" aria-label="Symptoms">
              {SYMPTOMS.map((x) => <button type="button" key={x} className={syms.includes(x) ? 'on' : ''} aria-pressed={syms.includes(x)} onClick={() => toggle(x)}>{syms.includes(x) && <Icon name="check" size={14} />}{x}</button>)}
            </div>
            <div className="cdoc-note">
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={900} placeholder="Anything else? When did it start, how many plants, recent rain or spray…" aria-label="More details" />
              {voice.supported && <button type="button" className={`ai-mic ${voice.listening ? 'on' : ''}`} onClick={voice.toggle} aria-label={voice.listening ? 'Stop listening' : 'Speak'} aria-pressed={voice.listening}><MicIcon /></button>}
            </div>
          </div>

          <div className="cdoc-submit">
            {err && <div className="cdoc-err" role="alert">{err}</div>}
            <button className="cdoc-btn big" disabled={!ready || mut.isPending}><Icon name="sparkle" size={20} />{mut.isPending ? STAGES[stage] : 'Check my crop'}</button>
            <p className="cdoc-wait">{mut.isPending ? 'This takes about 10 to 20 seconds.' : ready ? 'Free. Your photos are used only to answer this question.' : 'Add a photo, or pick what you see, to begin.'}</p>
          </div>
        </form>

        <div ref={top} />
        {mut.data && <Result r={mut.data} onAnswer={() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }} onVisit={() => setVisit(true)} />}
        {mut.data && <button className="cdoc-btn ghost" onClick={again}>Check another problem</button>}
      </div>
      {visit && <VisitRequestForm crop={crop} cropName={mut.data?.crop || crop} onClose={() => setVisit(false)} />}
    </div>
  )
}
