import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { MicIcon, useVoice } from '../lib/voice.jsx'
import { ProductCard } from './ui'
import Icon from './Icon'
import { SUPPORT_PHONE, SUPPORT_TEL, WHATSAPP_MESSAGE, WHATSAPP_NUMBER, WhatsAppIcon } from './WhatsAppButton'
import '../pages/ai.css'

const PAGES = {
  shop: ['/products', 'Browse all products'],
  crop_doctor: ['/crop-doctor', 'Diagnose from a photo'],
  nursery: ['/nursery', 'Nursery plants'],
  rentals: ['/rentals', 'Rent equipment'],
  market: ['/market', 'Sell your produce'],
  learn: ['/learn', 'Farmer guides'],
  farm_visit: ['/crop-assistant', 'Request a farm visit'],
}
const STARTERS = [
  'My cotton leaves are curling and sticky',
  'Which fertilizer for paddy at tillering stage?',
  'I want to plant banana. Where do I start?',
  'How do I spray safely?',
]
const KEY = 'agm_ai_chat'

// Plain-text answer: blank line = new paragraph, lines starting with "-" become a list.
function Reply({ text }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.split('\n').filter(Boolean)).filter((b) => b.length)
  return blocks.map((lines, i) => {
    const items = lines.filter((l) => /^\s*[-•*]\s+/.test(l))
    if (items.length === lines.length) return <ul key={i}>{items.map((l, j) => <li key={j}>{l.replace(/^\s*[-•*]\s+/, '')}</li>)}</ul>
    return <p key={i}>{lines.join(' ')}</p>
  })
}

export function ChatPanel({ onClose, full }) {
  const { lang } = useApp()
  const { data: status } = useQuery({ queryKey: ['ai-status'], queryFn: api.aiStatus, staleTime: 5 * 60 * 1000 })
  const [msgs, setMsgs] = useState(() => { try { return JSON.parse(sessionStorage.getItem(KEY)) || [] } catch { return [] } })
  const [text, setText] = useState('')
  const end = useRef(null)
  const voice = useVoice(lang, (t) => setText((x) => (x ? `${x} ${t}` : t)))

  useEffect(() => { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))) }, [msgs])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])

  const mut = useMutation({
    mutationFn: (history) => api.aiChat({ messages: history.map(({ role, content }) => ({ role, content })), lang }),
    onSuccess: (r) => setMsgs((m) => [...m, { role: 'assistant', content: r.reply, products: r.products, links: r.page_links, ups: r.follow_ups }]),
    onError: (e) => setMsgs((m) => [...m, { role: 'error', content: e.message }]),
  })
  const send = (q) => {
    const content = (q ?? text).trim()
    if (!content || mut.isPending) return
    const history = [...msgs.filter((m) => m.role !== 'error'), { role: 'user', content }]
    setMsgs([...msgs, { role: 'user', content }])
    setText('')
    mut.mutate(history)
  }
  const last = msgs[msgs.length - 1]

  return (
    <section className={`ai-chat ${full ? 'full' : ''}`} aria-label="KrishMitra AI assistant">
      <header className="ai-chat-head">
        <span className="ai-av"><Icon name="sparkle" size={18} /></span>
        <div><b>KrishMitra AI</b><small>{status && !status.enabled ? 'Basic mode · AI key not set' : 'Ask in your own language'}</small></div>
        {msgs.length > 0 && <button className="ai-link" onClick={() => setMsgs([])}>New chat</button>}
        {onClose && <button className="ai-x" onClick={onClose} aria-label="Close assistant"><Icon name="x" size={18} /></button>}
      </header>

      <div className="ai-scroll" role="log" aria-live="polite">
        {msgs.length === 0 && (
          <div className="ai-intro">
            <p>Namaste! I can help with crop problems, choosing products, planting and farm costs. You can type or speak.</p>
            <div className="ai-starters">{STARTERS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
            <Link to="/crop-doctor" className="ai-doctor-link"><Icon name="leaf" size={16} /> Have a photo? Use the Crop Doctor</Link>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`ai-msg ${m.role}`}>
            {m.role === 'assistant' && <span className="ai-av sm"><Icon name="sparkle" size={14} /></span>}
            <div className="ai-bubble">
              {m.role === 'assistant' ? <Reply text={m.content} /> : <p>{m.content}</p>}
              {m.products?.length > 0 && <div className="ai-prods">{m.products.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
              {m.links?.length > 0 && <div className="ai-links">{m.links.filter((l) => PAGES[l]).map((l) => <Link key={l} to={PAGES[l][0]} onClick={onClose}>{PAGES[l][1]} <Icon name="arrow" size={13} /></Link>)}</div>}
              {m.ups?.length > 0 && i === msgs.length - 1 && <div className="ai-ups">{m.ups.map((u) => <button key={u} onClick={() => send(u)}>{u}</button>)}</div>}
            </div>
          </div>
        ))}
        {mut.isPending && <div className="ai-msg assistant"><span className="ai-av sm"><Icon name="sparkle" size={14} /></span><div className="ai-bubble ai-typing" aria-label="Thinking"><i /><i /><i /></div></div>}
        <div ref={end} />
      </div>

      <form className="ai-input" onSubmit={(e) => { e.preventDefault(); send() }}>
        {voice.supported && <button type="button" className={`ai-mic ${voice.listening ? 'on' : ''}`} onClick={voice.toggle} aria-label={voice.listening ? 'Stop listening' : 'Speak your question'} aria-pressed={voice.listening}><MicIcon /></button>}
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={voice.listening ? 'Listening…' : 'Ask about a crop, product or plant…'} maxLength={1000} aria-label="Your question" />
        <button className="ai-send" disabled={!text.trim() || mut.isPending} aria-label="Send"><Icon name="arrow" size={18} /></button>
      </form>
      <p className="ai-fine">{last?.role === 'assistant' ? 'AI can make mistakes. ' : ''}Educational guidance only. Check the label and ask your agriculture officer before spraying.</p>
    </section>
  )
}

const GUIDE = [
  ['search', 'Find products', 'Search or browse pesticides, fertilizers and seeds. Open a product to see uses, label and price.', '/products', 'Browse products'],
  ['sparkle', 'Photo a crop problem', 'Upload a leaf photo. The AI Crop Doctor suggests causes and the right products.', '/crop-doctor', 'Open Crop Doctor'],
  ['sprout', 'Buy plants', 'Fruit, vegetable and timber saplings from verified nurseries, with bulk quotes.', '/nursery', 'Visit the Nursery'],
  ['tractor', 'Rent equipment', 'Sprayers, tractors and tools by the day, so you do not have to buy them.', '/rentals', 'See rentals'],
  ['tag', 'Sell your produce', 'List your harvest and get offers from buyers.', '/market', 'Open Market'],
  ['book', 'Learn', 'Short farmer guides on pests, spraying safely and crop care.', '/learn', 'Read guides'],
  ['receipt', 'Track your order', 'See orders, delivery status, returns and refunds in your account.', '/account', 'My account'],
]

function Guide({ onClose }) {
  return (
    <section className="hub-guide" aria-label="How to use KrishMitra">
      <header className="ai-chat-head">
        <span className="ai-av"><Icon name="book" size={18} /></span>
        <div><b>How to use KrishMitra</b><small>Quick guide, 7 things you can do</small></div>
        <button className="ai-x" onClick={onClose} aria-label="Close guide"><Icon name="x" size={18} /></button>
      </header>
      <ol className="hub-steps">
        {GUIDE.map(([ic, t, d, to, cta], i) => (
          <li key={t}>
            <span className="hub-no">{i + 1}</span>
            <div>
              <b><Icon name={ic} size={15} /> {t}</b>
              <p>{d}</p>
              <Link to={to} onClick={onClose}>{cta} <Icon name="arrow" size={13} /></Link>
            </div>
          </li>
        ))}
      </ol>
      <p className="ai-fine">Tip: in Ask AI you can speak in Hindi, Telugu, Tamil, Kannada or English.</p>
    </section>
  )
}

// Floating helper on every store page: hover (or tap) the KrishMitra button for the guide, Ask AI, WhatsApp and call.
// The full-page assistant at /ask-ai replaces the chat drawer there.
export default function AiChatWidget() {
  const [panel, setPanel] = useState(null) // null | 'chat' | 'guide'
  const [menu, setMenu] = useState(false)
  const box = useRef(null)
  const { pathname } = useLocation()
  useEffect(() => { setPanel(null); setMenu(false) }, [pathname])
  useEffect(() => {
    if (!menu) return
    const away = (e) => { if (!box.current?.contains(e.target)) setMenu(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [menu])

  const pick = (p) => { setPanel(p); setMenu(false) }
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`
  return (
    <>
      {panel === 'chat' && pathname !== '/ask-ai' && <div className="ai-drawer"><ChatPanel onClose={() => setPanel(null)} /></div>}
      {panel === 'guide' && <div className="ai-drawer guide"><Guide onClose={() => setPanel(null)} /></div>}
      {!panel && (
        <div ref={box} className={`hub ${menu ? 'open' : ''}`}>
          <div className="hub-menu" role="menu" aria-label="Help">
            <button role="menuitem" onClick={() => pick('guide')}><span className="hub-ic g"><Icon name="book" size={18} /></span><span className="hub-lab">App guide</span><i className="hub-go"><Icon name="arrow" size={14} /></i></button>
            {pathname !== '/ask-ai'
              ? <button role="menuitem" onClick={() => pick('chat')}><span className="hub-ic a"><Icon name="sparkle" size={18} /></span><span className="hub-lab">Ask AI</span><i className="hub-go"><Icon name="arrow" size={14} /></i></button>
              : <Link role="menuitem" to="/crop-doctor"><span className="hub-ic a"><Icon name="leaf" size={18} /></span><span className="hub-lab">Crop Doctor</span><i className="hub-go"><Icon name="arrow" size={14} /></i></Link>}
            <a role="menuitem" href={wa} target="_blank" rel="noopener noreferrer"><span className="hub-ic w"><WhatsAppIcon size={18} /></span><span className="hub-lab">WhatsApp</span><i className="hub-go"><Icon name="arrow" size={14} /></i></a>
            <a role="menuitem" href={SUPPORT_TEL} title={`Call +91 ${SUPPORT_PHONE}`}><span className="hub-ic c"><Icon name="phone" size={18} /></span><span className="hub-lab">Call us</span><i className="hub-go"><Icon name="arrow" size={14} /></i></a>
          </div>
          <button className="hub-btn" onClick={() => setMenu((v) => !v)} aria-label="Help: guide, Ask AI, WhatsApp and call" aria-haspopup="menu" aria-expanded={menu}>
            <span className="hub-man"><img src="/img/krishmitra-mark.png" alt="" width="32" height="26" draggable="false" /></span><span className="hub-x"><Icon name="x" size={24} /></span><i className="hub-dot" />
          </button>
        </div>
      )}
    </>
  )
}
