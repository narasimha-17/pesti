import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../lib/store'
import { call } from '../lib/api'
import Icon, { Logo } from '../components/Icon'
import { Select } from '../components/ui'
import './auth.css'

function OtpBoxes({ value, onChange }) {
  const refs = useRef([])
  const set = (i, ch) => {
    const d = value.split('')
    d[i] = ch.replace(/\D/g, '').slice(-1)
    onChange(d.join('').slice(0, 4))
    if (ch && i < 3) refs.current[i + 1]?.focus()
  }
  return (
    <div className="otp" role="group" aria-label="4-digit code">
      {[0, 1, 2, 3].map((i) => (
        <input key={i} ref={(el) => { refs.current[i] = el }} inputMode="numeric" maxLength={1} value={value[i] || ''} aria-label={`Digit ${i + 1}`}
          onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus() }} />
      ))}
    </div>
  )
}

// ---------- animated farm scene (pure SVG + CSS): sunrise, hills, crop rows, tractor, birds ----------
const ROW_X = [-770, -630, -490, -350, -210, -70, 70, 210, 350, 490, 630, 770, 910, 1050, 1190]
const PLANTS = []
ROW_X.forEach((xb, ri) => [0.34, 0.62, 0.92].forEach((t, ti) => {
  const y = 350 + 170 * t
  PLANTS.push({ x: 350 + (xb - 350) * t, y, s: 0.5 + t * 0.9, d: -((ri * 0.37 + ti * 0.9) % 3.2) })
}))
const TIPS = [
  ['paddy', 'Paddy · tillering stage', 'Scout before you spray'],
  ['drop', 'Water in the early morning', 'Less lost to evaporation'],
  ['bug', 'Check the leaf undersides', 'Many pests hide there'],
  ['spray', 'Spray in the evening', 'Cooler hours, calmer wind'],
]

function FarmScene() {
  return (
    <svg className="fs" viewBox="0 0 700 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g className="fs-sun"><circle cx="350" cy="262" r="150" fill="#ffe08a" opacity=".1" /><circle cx="350" cy="262" r="96" fill="#ffe08a" opacity=".2" /><circle cx="350" cy="262" r="50" fill="#fff1b8" /></g>
      <g className="fs-cloud c1"><ellipse cx="120" cy="196" rx="70" ry="13" fill="#fff" opacity=".16" /><ellipse cx="160" cy="185" rx="40" ry="11" fill="#fff" opacity=".16" /></g>
      <g className="fs-cloud c2"><ellipse cx="480" cy="222" rx="84" ry="15" fill="#fff" opacity=".13" /><ellipse cx="520" cy="210" rx="46" ry="12" fill="#fff" opacity=".13" /></g>
      <g className="fs-birds" fill="none" stroke="#e9fbd9" strokeWidth="2" strokeLinecap="round">
        <path className="b" d="M0 0q6-7 12 0q6-7 12 0" /><path className="b" style={{ animationDelay: '-.3s' }} transform="translate(30 14)" d="M0 0q5-6 10 0q5-6 10 0" /><path className="b" style={{ animationDelay: '-.6s' }} transform="translate(-26 18)" d="M0 0q5-6 10 0q5-6 10 0" />
      </g>
      <path d="M0 270C90 230 190 245 280 268C380 292 480 232 580 250C640 262 670 255 700 245V520H0Z" fill="#2c8c53" />
      <path d="M0 322C110 285 230 305 340 330C450 352 560 300 700 322V520H0Z" fill="#1b7345" />
      <path d="M0 356C150 346 550 346 700 356V520H0Z" fill="#0f5a36" />
      <g className="fs-rows" stroke="#9be86a" strokeOpacity=".5" strokeWidth="2" strokeDasharray="5 11" fill="none">
        {ROW_X.map((x) => <path key={x} d={`M350 352L${x} 520`} />)}
      </g>
      {PLANTS.map((p, i) => (
        <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.s.toFixed(2)})`}>
          <g className="fs-sway" style={{ animationDelay: `${p.d}s` }}>
            <path d="M0 0V-14" stroke="#4fb35a" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M0-8C-8-9-11-15-10-20C-4-19 0-14 0-8Z" fill="#8be85a" /><path d="M0-11C7-12 10-18 9-23C3-22 0-17 0-11Z" fill="#b6f27f" />
          </g>
        </g>
      ))}
      <g transform="translate(0 366) scale(.72)">
        <g className="fs-tractor">
          <g className="fs-bob">
            <rect x="82" y="8" width="5" height="18" rx="2" fill="#2b302d" />
            <rect x="42" y="22" width="52" height="17" rx="6" fill="#f5c542" />
            <rect x="12" y="2" width="36" height="38" rx="5" fill="#f5c542" />
            <rect x="18" y="8" width="24" height="19" rx="3" fill="#d7f0ff" />
            <rect x="10" y="34" width="86" height="8" rx="3" fill="#d49a1a" />
            <g className="fs-wheel"><circle cx="30" cy="44" r="19" fill="#1c211e" /><circle cx="30" cy="44" r="8" fill="#f5c542" /><path d="M30 28v32M14 44h32" stroke="#1c211e" strokeWidth="3" /></g>
            <g className="fs-wheel"><circle cx="86" cy="50" r="11" fill="#1c211e" /><circle cx="86" cy="50" r="4.5" fill="#f5c542" /><path d="M86 41v18M77 50h18" stroke="#1c211e" strokeWidth="2.2" /></g>
          </g>
        </g>
      </g>
    </svg>
  )
}

const SOW_X = [50, 130, 210, 290, 370, 450, 530, 610]
const SOW = []
;[[372, 0.62], [425, 0.88], [485, 1.18]].forEach(([y, sc], ri) => SOW_X.forEach((x, ci) => SOW.push({ x: x + (ri % 2) * 40 - 20, y, s: sc, d: ci * 0.55 + ri * 0.35 })))
const DROPS = Array.from({ length: 16 }, (_, i) => ({ x: 150 + ((i * 29) % 190), d: -((i * 0.31) % 1.6), t: 0.9 + (i % 4) * 0.15 }))

function SowScene() {
  return (
    <svg className="fs sow" viewBox="0 0 700 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g className="sow-sun"><circle cx="575" cy="118" r="78" fill="#fff6c8" opacity=".5" /><circle cx="575" cy="118" r="38" fill="#ffd54a" />
        <g className="sow-rays" stroke="#ffd54a" strokeWidth="4" strokeLinecap="round">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M575 62v-14" transform={`rotate(${i * 30} 575 118)`} />)}</g></g>
      <g className="fs-cloud c1"><ellipse cx="120" cy="150" rx="64" ry="14" fill="#fff" opacity=".85" /><ellipse cx="158" cy="137" rx="38" ry="13" fill="#fff" opacity=".85" /></g>
      <g className="fs-cloud c2"><ellipse cx="470" cy="232" rx="70" ry="14" fill="#fff" opacity=".7" /><ellipse cx="505" cy="220" rx="38" ry="12" fill="#fff" opacity=".7" /></g>
      <path d="M0 300C100 262 210 276 320 300C440 326 560 270 700 292V520H0Z" fill="#a7da7b" />
      <path d="M0 336C120 304 240 322 350 340C470 358 580 318 700 332V520H0Z" fill="#6fb858" />
      <path d="M0 352C160 344 540 344 700 352V520H0Z" fill="#7a4a2a" />
      <g stroke="#5a3520" strokeWidth="9" strokeLinecap="round" opacity=".55" fill="none">
        {[372, 408, 446, 488].map((y) => <path key={y} d={`M0 ${y}Q350 ${y - 12} 700 ${y}`} />)}
      </g>
      <g className="sow-cloud"><ellipse cx="232" cy="206" rx="92" ry="22" fill="#cfe3ee" /><ellipse cx="190" cy="192" rx="44" ry="20" fill="#dbeaf3" /><ellipse cx="262" cy="188" rx="50" ry="23" fill="#dbeaf3" /></g>
      <g stroke="#3d8fd1" strokeWidth="3" strokeLinecap="round">
        {DROPS.map((d, i) => <path key={i} className="sow-drop" d={`M${d.x} 232v13`} style={{ animationDelay: `${d.d}s`, animationDuration: `${d.t}s` }} />)}
      </g>
      {SOW.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s})`}>
          <ellipse cx="0" cy="1" rx="9" ry="3" fill="#4a2b17" opacity=".45" />
          <g className="sow-grow" style={{ animationDelay: `${p.d}s` }}>
            <path d="M0 0V-24" stroke="#3f9d4d" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M0-10C-10-11-14-18-12-24C-5-23 0-17 0-10Z" fill="#7fd45a" /><path d="M0-15C9-16 13-23 11-29C4-28 0-22 0-15Z" fill="#a6ea72" />
            <ellipse className="sow-head" cx="0" cy="-30" rx="3.4" ry="7" fill="#f5c542" />
          </g>
        </g>
      ))}
    </svg>
  )
}

function Pollen() {
  return <div className="fs-pollen" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 96}%`, animationDelay: `${-(i * 1.3) % 11}s`, animationDuration: `${9 + (i % 5) * 2}s`, '--s': `${4 + (i % 3) * 2}px` }} />)}</div>
}

function TipCard() {
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % TIPS.length), 4200); return () => clearInterval(t) }, [])
  const [ic, a, b] = TIPS[i]
  return <div className="float f2" key={i}><span className="dot"><Icon name={ic} size={18} /></span><div>{a}<small>{b}</small></div></div>
}

function Sprout() {
  return (
    <svg className="sp" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 22V11" stroke="#14532d" strokeWidth="2" strokeLinecap="round" /><path d="M12 12C12 7 8.5 5 4 5c0 5 3 7.5 8 7z" fill="#22a06b" /><path d="M12 14c0-4 3-6.5 8-6.5 0 4.5-3.2 6.5-8 6.5z" fill="#7ddc4b" />
    </svg>
  )
}

export function Auth({ register = false }) {
  const { login, toast } = useApp()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [method, setMethod] = useState(sp.get('phone') ? 'otp' : 'email') // email | otp
  const [show, setShow] = useState(false)
  const [f, setF] = useState({ name: '', email: sp.get('email') || '', phone: sp.get('phone') || '', password: '', gender: '' }) // the landing page can prefill these
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState(false)
  const [err, setErr] = useState({})
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const next = sp.get('next') || '/shop'

  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState([])
  useEffect(() => { if (!register) call('/auth/demo-accounts').then(setDemo).catch(() => {}) }, [register])

  const finish = (s) => {
    localStorage.setItem('agm_token', s.access_token); localStorage.setItem('agm_refresh', s.refresh_token)
    login(s.user); toast(register ? 'Account created' : 'Signed in'); const home = { admin: '/admin', supplier: '/supplier' }[s.user.role]
    nav(home && !sp.get('next') ? home : next)
  }

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (register && f.name.trim().length < 2) er.name = 'Enter your name'
    if (register && !f.gender) er.gender = 'Select a gender'
    if (method === 'email') {
      if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email address'
      if (f.password.length < 8) er.password = 'Use at least 8 characters'
    } else {
      if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = 'Enter a valid 10-digit mobile number'
      if (sent && otp.length < 4) er.otp = 'Enter the 4-digit code'
    }
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      if (method === 'otp') {
        if (!sent) { const r = await call('/auth/otp', { phone: f.phone }); setSent(true); toast(r.hint); return }
        finish(await call('/auth/otp', { phone: f.phone, code: otp, name: f.name }))
      } else {
        finish(await call(register ? '/auth/register' : '/auth/login', register
          ? { name: f.name, email: f.email, password: f.password, gender: f.gender }
          : { email: f.email, password: f.password }))
      }
    } catch (x) {
      setErr({ form: x.message })
    } finally { setBusy(false) }
  }

  return (
    <div className={`auth ${register ? 'register' : 'login'}`}>
      <section className="auth-form">
        <div className="auth-mob">{register ? <SowScene /> : <FarmScene />}</div>
        <div className="auth-top">
          <Link to="/" aria-label="KrishMitra home"><Logo /></Link>
          <Link to="/" aria-label="Back to home" className="link-arrow" style={{ fontSize: '.86rem' }}><Icon name="arrow" size={15} style={{ transform: 'scaleX(-1)' }} /> <span className="bh">Back to home</span></Link>
        </div>

        <form className="auth-card" onSubmit={submit} noValidate>
          <div>
            <span className="auth-eyebrow"><Sprout /> {register ? 'Join KrishMitra' : 'Namaste, farmer'}</span>
            <h1>{register ? 'Start shopping smarter' : 'Welcome back'}</h1>
            <p className="muted" style={{ margin: 0 }}>{register ? 'Track orders, save products and reorder in a tap.' : 'Sign in to track orders and pick up where you left off.'}</p>
          </div>

          <div className="method" role="radiogroup" aria-label="Sign in method">
            <button type="button" role="radio" aria-checked={method === 'email'} className={method === 'email' ? 'on' : ''} onClick={() => { setMethod('email'); setErr({}) }}><Icon name="mail" size={16} /> Email</button>
            <button type="button" role="radio" aria-checked={method === 'otp'} className={method === 'otp' ? 'on' : ''} onClick={() => { setMethod('otp'); setErr({}) }}><Icon name="phone" size={16} /> Mobile OTP</button>
          </div>

          {register && (
            <div className="af-row">
              <div className="af"><label htmlFor="a-name">Full name</label><div className="inp"><Icon name="user" size={18} /><input id="a-name" value={f.name} onChange={set('name')} autoComplete="name" placeholder="Ramesh Reddy" /></div>{err.name && <p className="err" role="alert">{err.name}</p>}</div>
              <div className="af">
                <label htmlFor="a-gender">Gender</label>
                <Select id="a-gender" icon="user" value={f.gender} onChange={(v) => setF({ ...f, gender: v })}
                  options={[['female', 'Female'], ['male', 'Male'], ['other', 'Other / prefer not to say']]} />
                {err.gender && <p className="err" role="alert">{err.gender}</p>}
              </div>
            </div>
          )}

          {method === 'email' ? (
            <>
              <div className="af"><label htmlFor="a-email">Email</label><div className="inp"><Icon name="mail" size={18} /><input id="a-email" type="email" value={f.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" /></div>{err.email && <p className="err" role="alert">{err.email}</p>}</div>
              <div className="af">
                <label htmlFor="a-pass" style={{ display: 'flex', justifyContent: 'space-between' }}>Password {!register && <a href="#main" className="forgot" onClick={(e) => { e.preventDefault(); toast('Password reset link would be emailed') }}>Forgot password?</a>}</label>
                <div className="inp"><Icon name="lock" size={18} /><input id="a-pass" type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete={register ? 'new-password' : 'current-password'} placeholder="At least 8 characters" />
                  <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'eyeoff' : 'eye'} size={18} /></button></div>
                {err.password && <p className="err" role="alert">{err.password}</p>}
              </div>
            </>
          ) : (
            <>
              <div className="af"><label htmlFor="a-phone">Mobile number</label><div className="inp"><span className="cc">+91</span><input id="a-phone" inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} autoComplete="tel-national" placeholder="98765 43210" /></div>{err.phone && <p className="err" role="alert">{err.phone}</p>}</div>
              {sent && <div className="af"><label>Enter the code we sent</label><OtpBoxes value={otp} onChange={setOtp} />{err.otp && <p className="err" role="alert">{err.otp}</p>}<button type="button" className="forgot" style={{ marginTop: 8, background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => toast('Code resent')}>Resend code</button></div>}
            </>
          )}

          {err.form && <p className="err" role="alert" style={{ marginBottom: 10 }}>{err.form}</p>}
          <button className="btn block" style={{ minHeight: 52 }} disabled={busy}>{busy ? 'Please wait…' : ''}{!busy && (method === 'otp' && !sent ? 'Send OTP' : register ? 'Create account' : 'Sign in')} {!busy && <Icon name="arrow" size={18} />}</button>

          {!register && demo.length > 0 && (
            <div className="demo-row">
              <b>Try a demo account</b>
              {demo.map((d) => {
                const name = d.email.split('@')[0], kind = d.role === 'customer' ? 'farmer' : d.role
                return <button type="button" key={d.email} title={d.email} onClick={() => { setMethod('email'); setF({ ...f, email: d.email, password: d.password }) }}>{name}{kind !== name && <i>{kind}</i>}</button>
              })}
            </div>
          )}

          <div className="or"><span>or</span></div>
          <button type="button" className="btn ghost block" onClick={() => toast('Google sign-in needs OAuth keys (backend phase)')}><span className="gmark">G</span> Continue with Google</button>

          <p className="auth-switch">{register
            ? <>Already have an account? <Link to={`/login${sp.get('next') ? `?next=${sp.get('next')}` : ''}`}>Sign in</Link></>
            : <>New to KrishMitra? <Link to={`/register${sp.get('next') ? `?next=${sp.get('next')}` : ''}`}>Create account</Link></>}</p>
          <p className="muted fine">By continuing you agree to our Terms and Privacy Policy. Crop-protection purchases need extra confirmation at checkout.</p>
        </form>
      </section>

      {register ? (
        <aside className="auth-side" aria-hidden="true">
          <div className="side-copy">
            <span className="hero-tag"><i>Free</i> Join KrishMitra today</span>
            <h2>Plant your account. Grow your season.</h2>
            <ol className="reg-steps">
              {['Create your account', 'Tell us what you grow', 'Get inputs at your village'].map((t, i) => <li key={t}><b>{i + 1}</b>{t}</li>)}
            </ol>
          </div>
          <div className="side-scene"><SowScene /></div>
          <Pollen />
          <div className="float f1"><span className="dot"><Icon name="sprout" size={18} /></span><div>Nursery plants<small>Saplings from verified nurseries</small></div></div>
          <TipCard />
        </aside>
      ) : (
        <aside className="auth-side" aria-hidden="true">
          <div className="side-copy">
            <span className="hero-tag"><i>New</i> Kharif season is live</span>
            <h2>Your season’s inputs, one sign-in away.</h2>
            <ul>
              <li><Icon name="truck" size={18} /> Track every order to your village</li>
              <li><Icon name="heart" size={18} /> Save products for each crop</li>
              <li><Icon name="receipt" size={18} /> GST invoices, always at hand</li>
            </ul>
          </div>
          <div className="side-scene"><FarmScene /></div>
          <Pollen />
          <div className="float f1"><span className="dot"><Icon name="truck" size={18} /></span><div>Order AGM-2609 shipped<small>Arriving Thursday, Guntur</small></div></div>
          <TipCard />
        </aside>
      )}
    </div>
  )
}
