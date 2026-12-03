import { useEffect, useRef, useState } from 'react'

const LOCALE = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN' }
const Rec = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

// Speak instead of type: many farmers find this easier in their own language. Uses the browser's speech
// recognition where it exists (Chrome, Edge, Android); `supported` is false elsewhere so the UI can hide the mic.
export function useVoice(lang, onText) {
  const [listening, setListening] = useState(false)
  const ref = useRef(null)
  const cb = useRef(onText)
  cb.current = onText
  useEffect(() => () => ref.current?.abort(), [])
  const toggle = () => {
    if (!Rec) return
    if (listening) { ref.current?.stop(); return }
    const r = new Rec()
    r.lang = LOCALE[lang] || 'en-IN'
    r.interimResults = false
    r.onresult = (e) => cb.current(Array.from(e.results).map((x) => x[0].transcript).join(' '))
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    ref.current = r
    setListening(true)
    r.start()
  }
  return { supported: !!Rec, listening, toggle }
}

export const MicIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v4" />
  </svg>
)
