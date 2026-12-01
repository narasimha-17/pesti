import { memo } from 'react'

// Flat, illustrated farm artwork for the landing page. Everything is inline SVG (no image files).

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i))

function Tree({ x, y, s = 1, c = '#3f8f2c', c2 = '#58a83a' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-4" width="6" height="22" rx="2" fill="#7a4a2b" />
      <g className="fs-tree" style={{ animationDelay: `${(x % 11) * -0.6}s` }}><circle cx="0" cy="-22" r="22" fill={c} />
      <circle cx="-10" cy="-14" r="14" fill={c2} opacity=".85" />
      <circle cx="12" cy="-26" r="12" fill={c2} opacity=".55" /></g>
    </g>
  )
}

function Leaf({ x, y, r = 0, s = 1, c = '#2f7d2a', v = '#58a83a' }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <g className="fs-sway" style={{ animationDelay: `${(Math.abs(r) % 7) * -0.7}s` }}>
        <path d="M0 0C20-60 90-86 170-70C150-20 80 22 0 0Z" fill={c} />
        <path d="M6-2C50-30 100-52 160-66" stroke={v} strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
    </g>
  )
}

function Cob({ x, y, r = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M0 0C-14-6-16-44 0-62C16-44 14-6 0 0Z" fill="#f6c83a" />
      <path d="M-9-40h18M-10-28h20M-9-16h18" stroke="#e0a91f" strokeWidth="2" />
      <path d="M0 6C-26-6-24-40-4-62C-14-34-8-14 0 6ZM0 6C26-6 24-40 4-62C14-34 8-14 0 6Z" fill="#4c9a2a" />
    </g>
  )
}

// Hero: barn, tractor, road, perspective fields, mountains, lake, foreground crops.
export function FarmHeroScene() {
  const gRows = range(17, (i) => 470 + i * 44)
  const yRows = range(15, (i) => 1060 + i * 48)
  return (
    <svg className="fs-scene" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="fsGreen"><path d="M762 352L990 352L1190 640L520 640Z" /></clipPath>
        <clipPath id="fsYellow"><path d="M990 352L1440 338L1440 640L1190 640Z" /></clipPath>
        <linearGradient id="fsLand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#92c847" /><stop offset="1" stopColor="#5fa82e" /></linearGradient>
      </defs>

      {/* distant mountains + lake */}
      <path d="M520 354L610 306L668 276L742 330L806 292L905 354Z" fill="#3f8fb8" />
      <path d="M440 354L560 318L690 354Z" fill="#5aa9cf" />
      <path d="M980 354L1110 312L1190 340L1300 298L1440 354Z" fill="#4a9bc4" />
      <path d="M1060 354L1190 330L1270 354Z" fill="#6fb5d8" />
      <path d="M0 356L90 316L180 350L260 330L340 356Z" fill="#5aa9cf" />
      <rect x="0" y="352" width="1440" height="288" fill="url(#fsLand)" />
      <path d="M905 352C950 336 1110 332 1262 346C1300 350 1260 366 1190 368C1060 372 950 370 905 352Z" fill="#6cc3ee" />
      <path d="M960 352C1030 344 1130 342 1210 348" stroke="#b9e6fb" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M0 430C140 388 320 380 530 398L530 640L0 640Z" fill="#7cbc3a" />
      <path d="M0 470C120 440 300 436 470 452L470 640L0 640Z" fill="#6fb335" />

      {/* trees on the horizon */}
      <Tree x={448} y={372} s={0.75} /><Tree x={486} y={366} s={0.6} c="#4c9a2a" /><Tree x={520} y={372} s={0.7} />
      <Tree x={1010} y={372} s={0.85} c="#4c9a2a" /><Tree x={1062} y={366} s={0.7} /><Tree x={1290} y={368} s={0.9} />

      {/* green field: perspective rows */}
      <path d="M762 352L990 352L1190 640L520 640Z" fill="#6fb83a" />
      <g clipPath="url(#fsGreen)">
        {gRows.map((x) => <line key={x} x1="876" y1="350" x2={x} y2="640" stroke="#4e982a" strokeWidth="6" />)}
        {gRows.map((x) => <line key={`l${x}`} x1="876" y1="350" x2={x + 14} y2="640" stroke="#a3d957" strokeWidth="2" />)}
      </g>
      {/* yellow field */}
      <path d="M990 352L1440 338L1440 640L1190 640Z" fill="#f3cf4a" />
      <g clipPath="url(#fsYellow)">
        {yRows.map((x) => <line key={x} x1="1215" y1="342" x2={x} y2="640" stroke="#e1b72e" strokeWidth="7" />)}
        {yRows.map((x) => <line key={`l${x}`} x1="1215" y1="342" x2={x + 18} y2="640" stroke="#fbe487" strokeWidth="2" />)}
      </g>
      {/* road */}
      <path d="M728 352L764 352L522 640L196 640Z" fill="#e8c8c3" />
      <path d="M764 352L770 352L540 640L522 640Z" fill="#f6e4e0" />
      <path d="M738 360L748 360L430 640L396 640Z" fill="#f0d7d3" opacity=".7" />

      {/* barn */}
      <g transform="translate(52 -14)">
      <ellipse cx="170" cy="566" rx="190" ry="14" fill="#2f6f22" opacity=".25" />
      <path d="M-30 470L40 452L40 566L-30 566Z" fill="#b53434" />
      <path d="M-40 446L96 388L96 408L-40 466Z" fill="#8e5bd0" />
      <path d="M-40 446L96 388" stroke="#b790ea" strokeWidth="3" />
      <path d="M40 566L40 454L92 402L208 402L260 454L260 566Z" fill="#c63d3a" />
      <path d="M28 460L90 390L210 390L272 460L256 468L204 410L96 410L44 468Z" fill="#8e5bd0" />
      {range(7, (i) => <path key={i} d={`M${60 + i * 28} ${430 - (i < 4 ? i * 6 : (6 - i) * 6)}L${70 + i * 28} 392`} stroke="#b790ea" strokeWidth="2" opacity=".8" />)}
      <rect x="112" y="474" width="76" height="92" fill="#f1c46b" stroke="#fff" strokeWidth="5" />
      <path d="M112 474L188 566M188 474L112 566" stroke="#b9862d" strokeWidth="5" />
      <rect x="126" y="420" width="48" height="36" fill="#f1c46b" stroke="#fff" strokeWidth="4" />
      <rect x="62" y="470" width="30" height="34" fill="#2c3550" stroke="#fff" strokeWidth="4" />
      <rect x="208" y="470" width="30" height="34" fill="#2c3550" stroke="#fff" strokeWidth="4" />
      {/* hay bales */}
      <g><circle cx="44" cy="580" r="30" fill="#f2c84d" /><circle cx="44" cy="580" r="20" fill="none" stroke="#d6a52a" strokeWidth="3" /><circle cx="44" cy="580" r="9" fill="none" stroke="#d6a52a" strokeWidth="3" /></g>
      <g><circle cx="96" cy="596" r="24" fill="#f2c84d" /><circle cx="96" cy="596" r="15" fill="none" stroke="#d6a52a" strokeWidth="3" /></g>
      </g>

      {/* tractor */}
      <g transform="translate(262 478)"><g className="fs-tractor">
        <ellipse cx="86" cy="86" rx="100" ry="9" fill="#2f6f22" opacity=".3" />
        <path d="M18 34h96l12 22v14H14Z" fill="#f4b928" />
        <rect x="14" y="28" width="62" height="30" rx="8" fill="#f4b928" />
        <rect x="96" y="2" width="56" height="62" rx="8" fill="#f4b928" />
        <rect x="104" y="10" width="40" height="30" rx="4" fill="#a9dcf5" />
        <rect x="92" y="-6" width="64" height="9" rx="4" fill="#d98e0d" />
        <rect x="26" y="8" width="7" height="24" fill="#555" />
        <rect x="22" y="3" width="15" height="7" rx="3" fill="#333" />
        <rect x="14" y="52" width="130" height="6" fill="#fff" opacity=".85" />
        <g className="fs-wheel"><circle cx="118" cy="68" r="31" fill="#2b2b2b" /><path d="M118 40V96M90 68H146M98 48L138 88M138 48L98 88" stroke="#555" strokeWidth="4" /><circle cx="118" cy="68" r="14" fill="#f4b928" /><circle cx="118" cy="68" r="5" fill="#2b2b2b" /></g>
        <g className="fs-wheel"><circle cx="34" cy="78" r="18" fill="#2b2b2b" /><path d="M34 62V94M18 78H50" stroke="#555" strokeWidth="3" /><circle cx="34" cy="78" r="8" fill="#f4b928" /></g>
        <g className="fs-smoke"><circle cx="29" cy="-4" r="5" fill="#fff" /><circle cx="29" cy="-4" r="4" fill="#fff" /><circle cx="29" cy="-4" r="3" fill="#fff" /></g>
      </g></g>

      {/* foreground crops */}
      <Leaf x={-14} y={650} r={-34} s={1.05} c="#2a7427" /><Leaf x={20} y={652} r={-74} s={0.9} c="#35852f" v="#6bbb45" /><Leaf x={110} y={656} r={-8} s={0.7} c="#3b8f33" v="#6bbb45" />
      <g>
        <ellipse cx="500" cy="600" rx="44" ry="34" fill="#f07b2c" /><ellipse cx="480" cy="600" rx="24" ry="34" fill="#f5953f" /><ellipse cx="520" cy="600" rx="24" ry="34" fill="#e0661a" />
        <path d="M500 568c-2-12 2-18 8-22" stroke="#4c7a1e" strokeWidth="7" fill="none" strokeLinecap="round" />
        <Leaf x={452} y={640} r={-150} s={0.6} c="#3b8f33" /><Leaf x={540} y={644} r={-26} s={0.65} c="#2a7427" />
      </g>
      <g><circle cx="640" cy="640" r="30" fill="#e5392f" /><path d="M627 614l13 8 13-8" stroke="#3d8a2d" strokeWidth="6" fill="none" strokeLinecap="round" /></g>
      <Leaf x={1440} y={640} r={-154} s={1.5} c="#2a7427" /><Leaf x={1360} y={640} r={-120} s={1.2} c="#35852f" v="#6bbb45" /><Leaf x={1230} y={650} r={-165} s={1} c="#3b8f33" v="#6bbb45" />
      <g className="fs-corn">
        <path d="M1396 640C1394 560 1392 440 1400 330" stroke="#3f9a2f" strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d="M1398 470C1350 440 1330 380 1340 330C1380 360 1398 410 1398 470Z" fill="#4aa634" />
        <path d="M1400 420C1450 390 1470 340 1462 300C1420 330 1402 370 1400 420Z" fill="#3b8f2d" />
        <path d="M1396 560C1340 540 1320 490 1326 440C1370 470 1394 510 1396 560Z" fill="#3b8f2d" />
        <Cob x={1384} y={540} r={-8} /><Cob x={1408} y={470} r={10} />
      </g>
    </svg>
  )
}

export function Cloud({ className = '', style }) {
  return (
    <svg className={`fs-cloud ${className}`} style={style} viewBox="0 0 170 80" aria-hidden="true" focusable="false">
      <g fill="#fff"><circle cx="46" cy="50" r="24" /><circle cx="82" cy="38" r="30" /><circle cx="124" cy="50" r="22" /><rect x="40" y="48" width="96" height="26" rx="13" /></g>
      <path d="M44 66h96" stroke="#d9eefa" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}

export function Plane() {
  return (
    <svg className="fs-plane-svg" viewBox="0 0 210 110" aria-hidden="true" focusable="false">
      <g>
        <path d="M66 74L40 90M146 74L160 90" stroke="#8a5a14" strokeWidth="3" />
        <path d="M58 40L58 76M96 40L96 76M138 40L138 76" stroke="#8a5a14" strokeWidth="3" />
        <rect x="30" y="30" width="130" height="12" rx="6" fill="#f6b72f" /><rect x="30" y="30" width="130" height="4" rx="2" fill="#ffd978" />
        <path d="M20 68C20 56 60 56 118 58L186 62C196 63 198 70 188 72L120 80C70 84 20 80 20 68Z" fill="#ee9b1d" />
        <path d="M20 68C20 60 36 58 50 58L50 76C34 76 20 74 20 68Z" fill="#c9341e" />
        <path d="M176 62L196 40L204 44L192 66Z" fill="#c9341e" /><path d="M170 72L200 84L196 88L164 78Z" fill="#c9341e" />
        <rect x="24" y="76" width="140" height="12" rx="6" fill="#f6b72f" /><rect x="24" y="76" width="140" height="4" rx="2" fill="#ffd978" />
        <circle cx="104" cy="52" r="9" fill="#a9dcf5" stroke="#fff" strokeWidth="2" /><circle cx="104" cy="49" r="5" fill="#f2c9a0" />
        <ellipse className="fs-prop" cx="14" cy="68" rx="4" ry="26" fill="#334" opacity=".45" />
        <circle cx="16" cy="68" r="5" fill="#8a5a14" />
        <circle cx="76" cy="94" r="8" fill="#2b2b2b" /><path d="M76 86L80 76" stroke="#555" strokeWidth="3" />
      </g>
    </svg>
  )
}

export function Butterfly() {
  return (
    <svg className="fs-bfly" viewBox="0 0 60 50" aria-hidden="true" focusable="false">
      <g className="wing l"><path d="M30 24C14 6 2 10 6 24C8 34 20 36 30 28Z" fill="#f59a2f" /><path d="M30 28C16 34 12 46 22 46C28 46 30 38 30 28Z" fill="#e67e1a" /></g>
      <g className="wing r"><path d="M30 24C46 6 58 10 54 24C52 34 40 36 30 28Z" fill="#f59a2f" /><path d="M30 28C44 34 48 46 38 46C32 46 30 38 30 28Z" fill="#e67e1a" /></g>
      <rect x="28" y="14" width="4" height="26" rx="2" fill="#5b3a1a" />
    </svg>
  )
}

// ---- Realistic countryside strip (bottom of the crop-slider section) ----
// Two stacked SVGs: a static one (textures + filters, painted once) and a light animated one (wheat, scarecrow, birds).
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }

function ridge(base, amp, seed, step = 12) {
  let d = 'M0 300'
  for (let x = 0; x <= 1440; x += step) {
    const h = 0.5 * Math.sin(x * 0.0061 + seed) + 0.3 * Math.sin(x * 0.0173 + seed * 2.3) + 0.2 * Math.sin(x * 0.043 + seed * 4.1)
    const y = base - amp * (1 - Math.abs(h)) + (rnd(x + seed * 50) - 0.5) * 3.2
    d += `L${x} ${y.toFixed(1)}`
  }
  return d + 'L1440 300Z'
}

// perspective patchwork: rays from a vanishing point, cut into bands
const VPX = 760
const VPY = 100
const RAYS = [-1500, -700, -260, 20, 170, 300, 430, 600, 790, 1000, 1220, 1450, 1800, 2400, 3400]
const YS = [108, 124, 148, 180, 216, 256]
const TRACK = 4 // wedge index used as the dirt track
const px = (bx, y) => VPX + ((bx - VPX) * (y - VPY)) / 200
const vy = (r, j) => YS[j] + (j === 0 ? 0 : (rnd(r * 5 + j * 3 + 1) - 0.5) * 9)
const CROPS = [[44, 62, 52], [88, 46, 40], [84, 54, 52], [50, 82, 54], [28, 36, 36], [100, 40, 32]]

const PATCHES = (() => {
  const out = []
  for (let j = 0; j < YS.length - 1; j++) {
    let prev = -1
    for (let r = 0; r < RAYS.length - 1; r++) {
      const pts = [[r, j], [r + 1, j], [r + 1, j + 1], [r, j + 1]].map(([rr, jj]) => `${px(RAYS[rr], vy(rr, jj)).toFixed(1)} ${vy(rr, jj).toFixed(1)}`)
      let t = Math.floor(rnd(r * 11 + j * 7 + 3) * CROPS.length)
      if (t === prev) t = (t + 1) % CROPS.length
      prev = t
      const [h, s, l] = CROPS[t]
      const jit = (rnd(r * 3 + j * 17) - 0.5) * 8
      out.push({ key: `${r}-${j}`, d: `M${pts.join('L')}Z`, fill: `hsl(${h} ${s}% ${l + jit}%)`, track: r === TRACK })
    }
  }
  return out
})()

const FURROWS = Array.from({ length: 96 }, (_, i) => -300 + i * 23)

function hedge(r, j, key) {
  const a = [px(RAYS[r], vy(r, j)), vy(r, j)]
  const b = [px(RAYS[r + 1], vy(r + 1, j)), vy(r + 1, j)]
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const sc = (a[1] - VPY) / 200
  const rad = 3 + 9 * sc
  const n = Math.max(2, Math.round(len / (rad * 0.7)))
  return (
    <g key={key}>
      {Array.from({ length: n }, (_, i) => {
        const t = i / Math.max(1, n - 1)
        const x = a[0] + (b[0] - a[0]) * t
        const y = a[1] + (b[1] - a[1]) * t
        return <circle key={i} cx={x} cy={y - rad * 0.4} r={rad * (0.8 + rnd(i * 7 + r) * 0.5)} fill="url(#fsr-leaf)" />
      })}
    </g>
  )
}

function OakTree({ x, y, s = 1, seed = 1 }) {
  const blobs = [[-34, -64, 30], [30, -68, 32], [0, -94, 34], [-40, -96, 24], [38, -98, 24], [0, -62, 36], [-16, -120, 22], [22, -122, 20], [-58, -72, 18], [58, -76, 18]]
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="52" cy="3" rx="84" ry="9" fill="#14300a" opacity=".34" filter="url(#fsr-soft)" />
      <path d="M-12 5C-8-16-7-40-5-64L7-64C8-40 9-16 15 5C7 1-4 2-12 5Z" fill="url(#fsr-bark)" />
      <path d="M-5-46C-20-56-30-68-36-82M6-52C20-62 30-74 36-86" stroke="#5a3d25" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g filter="url(#fsr-leafy)">
        <ellipse cx="0" cy="-84" rx="68" ry="52" fill="#244a18" />
        {blobs.map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} fill="url(#fsr-leaf)" />)}
        {Array.from({ length: 26 }, (_, i) => {
          const a = rnd(seed * 31 + i) * Math.PI * 2
          const d = 18 + rnd(seed * 17 + i * 3) * 46
          return <circle key={`h${i}`} cx={Math.cos(a) * d * 0.95 + 12} cy={-88 + Math.sin(a) * d * 0.7 - 8} r={3 + rnd(i + seed) * 5} fill="#9ccf5c" opacity=".55" />
        })}
      </g>
    </g>
  )
}

function Meadow() {
  const top = 'M0 252C90 238 200 246 320 240C470 232 560 250 700 244C860 238 960 252 1100 244C1240 236 1340 246 1440 240L1440 300L0 300Z'
  const flowers = Array.from({ length: 70 }, (_, i) => {
    const x = rnd(i * 3.7) * 1440
    const y = 258 + rnd(i * 9.1) * 38
    const c = ['#fff6d8', '#ffd84a', '#f4f0ff', '#e9a1c8'][i % 4]
    return <circle key={i} cx={x} cy={y} r={0.9 + (y - 258) / 30} fill={c} opacity=".9" />
  })
  return (
    <g>
      <path d={top} fill="url(#fsr-meadow)" />
      <path d={top} fill="#000" filter="url(#fsr-blades)" opacity=".5" clipPath="url(#fsr-meadowclip)" />
      {flowers}
    </g>
  )
}

function StaticLayer() {
  return (
    <svg className="fs-strip" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="fsr-m1" gradientUnits="userSpaceOnUse" x1="0" y1="52" x2="0" y2="118"><stop offset="0" stopColor="#9cb8cc" /><stop offset="1" stopColor="#d8e6ee" /></linearGradient>
        <linearGradient id="fsr-m2" gradientUnits="userSpaceOnUse" x1="0" y1="74" x2="0" y2="120"><stop offset="0" stopColor="#7899b0" /><stop offset="1" stopColor="#bcd1de" /></linearGradient>
        <linearGradient id="fsr-mist" gradientUnits="userSpaceOnUse" x1="0" y1="84" x2="0" y2="190"><stop offset="0" stopColor="#eef6fb" stopOpacity="0" /><stop offset=".2" stopColor="#eef6fb" stopOpacity=".8" /><stop offset=".5" stopColor="#eef6fb" stopOpacity=".34" /><stop offset="1" stopColor="#eef6fb" stopOpacity="0" /></linearGradient>
        <linearGradient id="fsr-fadeg" gradientUnits="userSpaceOnUse" x1="0" y1="108" x2="0" y2="196"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <linearGradient id="fsr-meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b9a2b" /><stop offset=".7" stopColor="#78b536" /><stop offset="1" stopColor="#8cc63f" /></linearGradient>
        <linearGradient id="fsr-bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#35241a" /><stop offset=".6" stopColor="#6e5032" /><stop offset="1" stopColor="#8a6a43" /></linearGradient>
        <linearGradient id="fsr-trk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9c29a" /><stop offset="1" stopColor="#b48c58" /></linearGradient>
        <radialGradient id="fsr-leaf" cx=".68" cy=".28" r=".85"><stop offset="0" stopColor="#8cc152" /><stop offset=".5" stopColor="#4d8a2d" /><stop offset="1" stopColor="#2a5a1c" /></radialGradient>
        <radialGradient id="fsr-sun" gradientUnits="userSpaceOnUse" cx="1180" cy="150" r="240"><stop offset="0" stopColor="#fff4cf" stopOpacity=".6" /><stop offset=".4" stopColor="#fff4cf" stopOpacity=".18" /><stop offset=".7" stopColor="#fff4cf" stopOpacity="0" /><stop offset="1" stopColor="#fff4cf" stopOpacity="0" /></radialGradient>
        <clipPath id="fsr-ground"><rect x="0" y="106" width="1440" height="194" /></clipPath>
        <clipPath id="fsr-meadowclip"><path d="M0 252C90 238 200 246 320 240C470 232 560 250 700 244C860 238 960 252 1100 244C1240 236 1340 246 1440 240L1440 300L0 300Z" /></clipPath>
        <mask id="fsr-fm" maskUnits="userSpaceOnUse" x="0" y="100" width="1440" height="200"><rect x="0" y="100" width="1440" height="200" fill="url(#fsr-fadeg)" /></mask>
        <filter id="fsr-rock" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.07" numOctaves="4" seed="3" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 .24  0 0 0 0 .32  0 0 0 0 .42  0 0 0 1.5 -.5" result="t" />
          <feComposite in="t" in2="SourceAlpha" operator="in" result="tc" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="tc" /></feMerge>
        </filter>
        <filter id="fsr-grain" filterUnits="userSpaceOnUse" x="0" y="100" width="1440" height="200">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.35" numOctaves="3" seed="7" />
          <feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .12  0 0 0 0 .02  0 0 0 1.7 -.66" />
        </filter>
        <filter id="fsr-grain2" filterUnits="userSpaceOnUse" x="0" y="100" width="1440" height="200">
          <feTurbulence type="fractalNoise" baseFrequency="0.55 0.9" numOctaves="2" seed="11" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .8  0 0 0 1.4 -.62" />
        </filter>
        <filter id="fsr-blades" filterUnits="userSpaceOnUse" x="0" y="230" width="1440" height="70">
          <feTurbulence type="fractalNoise" baseFrequency="0.5 0.06" numOctaves="2" seed="5" />
          <feColorMatrix type="matrix" values="0 0 0 0 .1  0 0 0 0 .3  0 0 0 0 .04  0 0 0 1.8 -.7" />
        </filter>
        <filter id="fsr-leafy" x="-25%" y="-25%" width="150%" height="150%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="17" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="fsr-soft" x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="3.5" /></filter>
        <filter id="fsr-haze" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation=".7" /></filter>
      </defs>

      {/* mountains, far to near, with rocky texture */}
      <path d={ridge(100, 40, 1.3)} fill="url(#fsr-m1)" filter="url(#fsr-rock)" />
      <path d={ridge(108, 26, 4.1)} fill="url(#fsr-m2)" filter="url(#fsr-rock)" />

      {/* field patchwork */}
      <rect x="0" y="106" width="1440" height="194" fill="#8aa84a" />
      <g clipPath="url(#fsr-ground)">
        {PATCHES.map((p) => <path key={p.key} d={p.d} fill={p.fill} stroke={p.fill} strokeWidth=".6" />)}
        <g mask="url(#fsr-fm)">
          {FURROWS.map((bx) => <line key={bx} x1={VPX} y1={VPY} x2={bx} y2="300" stroke="#2a2208" strokeOpacity=".13" strokeWidth="3.2" />)}
          {FURROWS.map((bx) => <line key={`l${bx}`} x1={VPX} y1={VPY} x2={bx + 9} y2="300" stroke="#fff8d0" strokeOpacity=".16" strokeWidth="1.1" />)}
        </g>
        {PATCHES.filter((p) => p.track).map((p) => <path key={`t${p.key}`} d={p.d} fill="url(#fsr-trk)" />)}
        <rect x="0" y="100" width="1440" height="200" filter="url(#fsr-grain)" opacity=".55" />
        <rect x="0" y="100" width="1440" height="200" filter="url(#fsr-grain2)" opacity=".3" />
      </g>

      {/* hedgerows between the fields */}
      <g filter="url(#fsr-leafy)">
        {[2, 3, 5, 6, 8, 10, 12].map((r) => hedge(r, 2, `a${r}`))}
        {[1, 3, 7, 9, 11].map((r) => hedge(r, 3, `b${r}`))}
      </g>

      {/* distant treeline, poplars and a farmhouse */}
      <g filter="url(#fsr-haze)">
        {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={rnd(i * 2.1) * 1440} cy={108 + rnd(i * 5.3) * 3} r={2 + rnd(i * 1.7) * 3.2} fill={`hsl(${105 + rnd(i) * 20} 26% ${34 + rnd(i * 4) * 10}%)`} />)}
        {Array.from({ length: 12 }, (_, i) => <ellipse key={`p${i}`} cx={90 + i * 118 + rnd(i) * 40} cy={104} rx="2" ry="8.5" fill="#4d7340" opacity=".85" />)}
        <rect x="372" y="111" width="17" height="7" fill="#eadfca" />
        <path d="M368 111.5L380.5 104.5L393 111.5Z" fill="#a8452f" />
        <rect x="378" y="113" width="4" height="5" fill="#6d5a45" />
      </g>

      {/* morning mist over the middle distance */}
      <rect x="0" y="92" width="1440" height="100" fill="url(#fsr-mist)" />

      {/* trees */}
      <OakTree x={158} y={208} s={0.82} seed={3} />
      <OakTree x={930} y={176} s={0.46} seed={7} />
      <OakTree x={1262} y={226} s={1.3} seed={11} />

      {/* sunlight from upper right */}
      <rect x="0" y="0" width="1440" height="260" fill="url(#fsr-sun)" />

      <Meadow />
    </svg>
  )
}

function Stalks({ n, x0, x1, base, hMin, hMax, tone, seed }) {
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + rnd(seed + i * 1.37) * (x1 - x0)
    const h = hMin + rnd(seed + i * 2.11) * (hMax - hMin)
    const lean = (rnd(seed + i * 3.3) - 0.5) * 16
    const tx = x + lean
    const ty = base - h
    return (
      <g key={i}>
        <path d={`M${x.toFixed(1)} ${base}Q${(x + lean * 0.2).toFixed(1)} ${(base - h * 0.55).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`} stroke={tone.stem} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${(lean * 1.4).toFixed(1)})`}>
          <ellipse cx="0" cy="-7" rx="2.5" ry="8.5" fill={tone.ear} />
          <path d="M-2.2-4L-4.4-1M2.2-6L4.4-3M-2.2-9L-4.4-6M2.2-11L4.4-8" stroke={tone.ear2} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M0-14L-1.8-27M0-14L1.8-27M0-13L0-28" stroke={tone.awn} strokeWidth=".55" />
        </g>
      </g>
    )
  })
}

function Scarecrow({ x, y, s = 1.3 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="16" cy="3" rx="36" ry="5" fill="#16300a" opacity=".32" />
      <g className="fs-scare">
        <rect x="-2.5" y="-86" width="5" height="90" fill="url(#fsa-wood)" />
        <rect x="-41" y="-61" width="82" height="4.5" rx="2" fill="url(#fsa-wood)" transform="rotate(-2 0 -59)" />
        {/* trousers */}
        <path d="M-13 -32L-15 -3L-6 -2L-1 -24L2 -24L7 -2L16 -3L13 -32Z" fill="#37557d" />
        <path d="M-12 -14l5 0l0 5l-5 0Z" fill="#a5834f" /><path d="M7 -20l5 0l0 5l-5 0Z" fill="#7f5a3d" />
        <path d="M-15 -3l-2 3l3 -1l1 2l2 -3ZM16 -3l2 3l-3 -1l-1 2l-2 -3Z" fill="#37557d" />
        {/* shirt + sleeves */}
        <path d="M-18 -66L18 -66L20 -31L-20 -31Z" fill="url(#fsa-plaid)" />
        <path d="M-18 -64L-42 -61L-44 -51L-28 -53L-18 -47Z" fill="url(#fsa-plaid)" />
        <path d="M18 -64L42 -61L44 -51L28 -53L18 -47Z" fill="url(#fsa-plaid)" />
        <path d="M-18 -66L18 -66L18 -61L-18 -61Z" fill="#000" opacity=".12" />
        <path d="M-4 -66L0 -56L4 -66Z" fill="#e8d6a8" opacity=".55" />
        {/* straw tufts */}
        <g stroke="#d9b441" strokeWidth="1.2" strokeLinecap="round">
          <path d="M-44 -54l-8 -5M-44 -53l-9 0M-44 -52l-8 5M-43 -50l-6 8" />
          <path d="M44 -54l8 -5M44 -53l9 0M44 -52l8 5M43 -50l6 8" />
          <path d="M-14 -31l-3 6M-6 -31l-1 7M3 -31l2 6M12 -31l4 5" />
          <path d="M-3 -67l-3 -4M0 -67l0 -5M3 -67l3 -4" />
        </g>
        {/* head */}
        <circle cx="0" cy="-76" r="9.5" fill="url(#fsa-sack)" />
        <circle cx="-3.4" cy="-78" r="1.5" fill="#2b2118" /><circle cx="3.4" cy="-78" r="1.5" fill="#2b2118" />
        <path d="M-4 -72.4Q0 -70 4 -72.4" stroke="#3a2b1c" strokeWidth="1" fill="none" />
        <path d="M-3 -73l0 2.4M0 -72.2l0 2.4M3 -73l0 2.4" stroke="#3a2b1c" strokeWidth=".7" />
        {/* straw hat */}
        <ellipse cx="0" cy="-83" rx="21" ry="4.6" fill="#c9a24a" />
        <ellipse cx="0" cy="-83.6" rx="21" ry="4.6" fill="none" stroke="#8a6a26" strokeWidth=".8" />
        <path d="M-10.5 -83.5C-11 -98 11 -98 10.5 -83.5Z" fill="#d9b659" />
        <rect x="-10.6" y="-87" width="21.2" height="3.4" fill="#5a3a1c" />
        <path d="M-6 -95l-1 6M-2 -96l0 7M3 -96l0 7M7 -94l1 6" stroke="#b4903c" strokeWidth=".6" />
        {/* crow on the right arm */}
        <g transform="translate(32 -64)">
          <path d="M-9 -2L-14 3L-7 1Z" fill="#14151b" />
          <ellipse cx="0" cy="-3.2" rx="7" ry="3.8" fill="#1b1d26" />
          <path d="M-5 -5C-2 -8 3 -7 5 -4C1 -3 -2 -2 -5 -3Z" fill="#2c3040" />
          <circle cx="6" cy="-6.6" r="2.7" fill="#1b1d26" />
          <path d="M8.2 -7.2L12.4 -6L8.4 -5Z" fill="#3a3a42" />
          <circle cx="6.8" cy="-7.2" r=".55" fill="#fff" />
          <path d="M-1 0.4L-1 2.6M2 0.4L2 2.6" stroke="#14151b" strokeWidth=".7" />
        </g>
      </g>
    </g>
  )
}

function AnimLayer() {
  const wheat = { stem: '#6d9a2f', ear: '#d6ae3c', ear2: '#b98a22', awn: '#e6c765' }
  const wheat2 = { stem: '#4f8626', ear: '#c99a2c', ear2: '#a97a1a', awn: '#dcb44f' }
  const wheat3 = { stem: '#3b7420', ear: '#bb8920', ear2: '#946610', awn: '#cfa23f' }
  return (
    <svg className="fs-strip fs-anim" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="fsa-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4a3320" /><stop offset=".6" stopColor="#7a5a38" /><stop offset="1" stopColor="#9b7a4f" /></linearGradient>
        <radialGradient id="fsa-sack" cx=".62" cy=".35" r=".8"><stop offset="0" stopColor="#ecd5a1" /><stop offset="1" stopColor="#b8975a" /></radialGradient>
        <pattern id="fsa-plaid" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#b4432d" /><rect y="3" width="8" height="2" fill="#6e1f12" opacity=".6" /><rect x="3" width="2" height="8" fill="#6e1f12" opacity=".6" /><rect y="0" width="8" height="1" fill="#f0d7a8" opacity=".35" />
        </pattern>
      </defs>

      <g className="fs-birds" fill="none" stroke="#3b4658" strokeWidth="1.3" strokeLinecap="round">
        <path d="M0 52q5 -6 10 0q5 -6 10 0" /><path d="M34 44q4 -5 8 0q4 -5 8 0" /><path d="M20 66q4 -5 8 0q4 -5 8 0" /><path d="M64 58q3 -4 6 0q3 -4 6 0" />
      </g>

      <Scarecrow x={650} y={232} s={1.45} />

      <g className="fs-gr" style={{ animationDelay: '-1.2s' }}><Stalks n={46} x0={0} x1={1440} base={280} hMin={34} hMax={58} tone={wheat} seed={5} /></g>
      <g className="fs-gr g2" style={{ animationDelay: '-3s' }}><Stalks n={36} x0={0} x1={1440} base={292} hMin={46} hMax={80} tone={wheat2} seed={23} /></g>
      <g className="fs-gr g3" style={{ animationDelay: '-.4s' }}><Stalks n={20} x0={-20} x1={420} base={306} hMin={64} hMax={108} tone={wheat3} seed={41} /></g>
      <g className="fs-gr g3" style={{ animationDelay: '-2.2s' }}><Stalks n={22} x0={1020} x1={1460} base={306} hMin={64} hMax={112} tone={wheat3} seed={59} /></g>
    </svg>
  )
}

export const FieldStrip = memo(function FieldStrip() {
  return (
    <>
      <StaticLayer />
      <AnimLayer />
    </>
  )
})

// Roots hanging from the top edge of the soil section.
export function SoilTop() {
  const root = (x, h, s = 1) => (
    <g key={x} transform={`translate(${x} 0) scale(${s})`} stroke="#e8a56a" strokeWidth="4" fill="none" strokeLinecap="round"><g className="fs-root" style={{ animationDelay: `${(x % 5) * -0.9}s` }}>
      <path d={`M0 0C4 ${h * 0.3} -6 ${h * 0.6} 2 ${h}`} />
      <path d={`M2 ${h * 0.35}C20 ${h * 0.45} 30 ${h * 0.6} 34 ${h * 0.8}`} strokeWidth="3" />
      <path d={`M-2 ${h * 0.55}C-22 ${h * 0.62} -30 ${h * 0.75} -34 ${h * 0.92}`} strokeWidth="3" />
      <path d={`M2 ${h * 0.7}C12 ${h * 0.78} 18 ${h * 0.85} 20 ${h * 0.95}`} strokeWidth="2" />
    </g></g>
  )
  return (
    <svg className="fs-roots" viewBox="0 0 1440 150" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
      {root(150, 96, 1)}{root(330, 120, 1.1)}{root(520, 80, 0.9)}{root(800, 70, 0.8)}{root(1000, 118, 1.1)}{root(1200, 92, 1)}{root(1330, 124, 1.15)}
      {range(16, (i) => <ellipse key={i} cx={60 + i * 90 + (i % 3) * 22} cy={96 + (i % 4) * 14} rx={7 + (i % 3) * 2} ry={4} fill="#4a261f" opacity=".55" transform={`rotate(${(i * 37) % 40 - 20} ${60 + i * 90} ${100})`} />)}
    </svg>
  )
}

function Mushroom({ x, y, s = 1, cap = '#d9483b', dots = true }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="fs-mush" style={{ animationDelay: `${(x % 9) * -0.5}s` }}><path d="M-8 0C-10-24-6-34 0-34C6-34 10-24 8 0Z" fill="#f0e2c8" />
      <path d="M-34-30C-34-70 34-70 34-30C34-22 20-26 0-26C-20-26-34-22-34-30Z" fill={cap} />
      {dots && <g fill="#fff" opacity=".9"><circle cx="-14" cy="-48" r="5" /><circle cx="8" cy="-56" r="6" /><circle cx="20" cy="-42" r="4" /></g>}</g>
    </g>
  )
}
function Coins({ x, y, n = 4, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}><g className="fs-coin" style={{ animationDelay: `${(x % 7) * -0.4}s` }}>
      {range(n, (i) => (
        <g key={i} transform={`translate(0 ${-i * 11})`}>
          <ellipse cx="0" cy="10" rx="34" ry="12" fill="#d6951a" /><rect x="-34" y="0" width="68" height="10" fill="#d6951a" />
          <ellipse cx="0" cy="0" rx="34" ry="12" fill="#f6c335" /><ellipse cx="0" cy="0" rx="22" ry="7" fill="none" stroke="#e0a21d" strokeWidth="2" />
        </g>
      ))}
    </g></g>
  )
}
function Rock({ x, y, s = 1, c = '#8e8a99' }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M-26 0L-18-16L-2-22L16-14L26 0Z" fill={c} />
}

// Mushrooms, coins and rocks along the bottom of the soil section.
export function SoilBottom() {
  return (
    <svg className="fs-soilbot" viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <Mushroom x={36} y={200} s={1.1} /><Mushroom x={96} y={206} s={0.7} cap="#e87b4a" dots={false} /><Mushroom x={150} y={206} s={0.55} />
      <Rock x={250} y={196} s={1.1} /><Rock x={300} y={200} s={0.7} c="#a29eae" />
      <Coins x={402} y={200} n={3} s={0.95} /><Coins x={470} y={206} n={2} s={0.8} />
      <Mushroom x={700} y={206} s={1.25} cap="#d9483b" /><Mushroom x={780} y={208} s={0.6} cap="#e8b04a" dots={false} />
      <Coins x={930} y={206} n={4} s={1} /><Coins x={1010} y={206} n={2} s={0.8} />
      <Rock x={1110} y={200} s={1} /><Rock x={1156} y={204} s={0.65} c="#a29eae" />
      <Mushroom x={1250} y={206} s={0.9} cap="#e87b4a" dots={false} /><Mushroom x={1320} y={204} s={1.2} /><Mushroom x={1396} y={208} s={0.6} cap="#d9483b" />
    </svg>
  )
}

// Gently moving wave used to blend one section into the next. `flip` puts the fill above (for a section's top edge).
export function Wave({ fill, flip = false, className = '' }) {
  const d = 'M0 80V40C180 0 360 0 540 28S900 76 1100 56S1340 14 1440 40V80Z'
  return (
    <div className={`ls-wave ${flip ? 'flip' : ''} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 2880 80" preserveAspectRatio="none" focusable="false"><g fill={fill}><path d={d} /><path d={d} transform="translate(1440 0)" /></g></svg>
    </div>
  )
}
