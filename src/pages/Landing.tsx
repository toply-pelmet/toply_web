import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { loadImage } from '../lib/media'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const DESIGNS = [
  { id: 'linear', name: 'Linear', line: 'Straight, square, quiet.', shape: 'M2 4h60v12H2z' },
  { id: 'aurora', name: 'Aurora', line: 'Soft, curving ends.', shape: 'M8 4h48a6 6 0 0 1 0 12H8A6 6 0 0 1 8 4z' },
  { id: 'float', name: 'Float', line: 'A lower edge that lifts in an arch.', shape: 'M2 2h60v16h-5Q32 1 7 18H2z' },
  { id: 'shadow', name: 'Shadow', line: 'Three tiers, each casting its own shadow.', shape: 'M2 2h60v4.5H2zM5 7.75h54v4.5H5zM8 13.5h48V18H8z' },
]

const FINISHES = [
  { id: 'white', name: 'Matte White', color: '#e6e2d9', tone: 'dark', grain: false },
  { id: 'teak', name: 'Teak', color: '#8d5c33', tone: 'light', grain: true },
  { id: 'walnut', name: 'Walnut', color: '#452c1e', tone: 'light', grain: true },
  { id: 'black', name: 'Matte Black', color: '#262624', tone: 'light', grain: false },
  { id: 'oak', name: 'Light Oak', color: '#c4a071', tone: 'dark', grain: true },
]

type Design = (typeof DESIGNS)[number]
type Finish = (typeof FINISHES)[number]

const finishImage = (d: Design, f: Finish) => `/renders/finish-${d.id}-${f.id}.webp`
const swatch = (f: Finish) => (f.grain ? `${f.color} url("/renders/grain-${f.id}.webp") center / cover` : f.color)

/* ---------- scroll film ---------- */

const PLATES = {
  bare: '/film/bare.webp',
  fitted: '/film/fitted.webp',
  glow: '/film/glow.webp',
  lamps: '/film/lamps.webp',
  sun: '/film/sun.webp',
}
type Plate = keyof typeof PLATES
type Film = { plates: Partial<Record<Plate, HTMLImageElement>>; strips: HTMLImageElement[]; logo?: HTMLImageElement }

const STRIP_COUNT = 40
const STRIP_SRC = (i: number) => `/film/strip-${String(i + 1).padStart(2, '0')}.webp`
const STRIP_BOX = { x: 0.26, y: 0.06, w: 0.64, h: 0.24 }
// [scroll progress, strip frame]
const STRIP_KEYS = [[0.13, -1], [0.31, 7], [0.35, 7], [0.52, 19], [0.55, 19], [0.76, 39]]
const LIGHTS = [
  { plate: 'glow', from: 0.78, to: 0.84 },
  { plate: 'lamps', from: 0.84, to: 0.89 },
  { plate: 'sun', from: 0.88, to: 0.97 },
] as const
const SEATED_AT = 0.76
// The logo rendered into the fitted plates is about 32px wide and blurs when scaled up, so a sharp one
// is drawn over it. Fractions of a plate: the patch to hide, and where the sharp logo goes.
const OLD_LOGO = { x: 1446 / 1920, y: 201 / 1080, w: 42 / 1920, h: 36 / 1080 }
const NEW_LOGO = { x: 1467 / 1920, y: 218 / 1080, w: 46 / 1920 }
// While the pelmet settles, the baked logo travels: [dx, dy] from its seated spot, in render pixels,
// for strip frames 25-40. Earlier frames do not show it.
const LOGO_FIRST_STRIP = 24
const LOGO_TRAVEL = [
  [80, -55], [75, -52], [68, -47], [61, -41], [52, -36], [45, -31], [39, -27], [31, -21],
  [22, -17], [18, -12], [13, -9], [8, -5], [5, -4], [2, -1], [1, 0], [0, 0],
]
const CAPTIONS = [
  { from: 0, title: 'The detail you never knew was missing.', body: 'Modern pelmets for your home.' },
  { from: 0.14, title: 'A room, and a bare rod.' },
  { from: 0.35, title: 'The brackets come away.' },
  { from: 0.55, title: 'One piece settles over the rod.' },
  { from: 0.8, title: 'Now it feels like home.' },
]
const FOCUS_X = 0.58
const STACKED = '(max-width: 860px), (max-aspect-ratio: 6/5)'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ramp = (v: number, from: number, to: number) => clamp01((v - from) / (to - from))
const ease = (v: number) => v * v * (3 - 2 * v)

function stripAt(t: number) {
  const k = STRIP_KEYS.findIndex(([at]) => at >= t)
  if (k === 0) return -1
  if (k < 0) return STRIP_COUNT - 1
  const [a, from] = STRIP_KEYS[k - 1]
  const [b, to] = STRIP_KEYS[k]
  return from + (to - from) * ramp(t, a, b)
}

function drawFilm(ctx: CanvasRenderingContext2D, { plates, strips, logo }: Film, t: number, stacked: boolean) {
  const { width, height } = ctx.canvas
  const bare = plates.bare
  if (!bare) return
  const zoom = stacked ? 0 : 0.16 * ease(ramp(t, 0.04, 0.3)) * (1 - ease(ramp(t, 0.76, 0.98)))
  const scale = Math.max(width / bare.width, height / bare.height) * (1 + zoom)
  const w = bare.width * scale
  const h = bare.height * scale
  const x = Math.min(0, Math.max(width - w, width * (stacked ? 0.5 : 0.62) - w * FOCUS_X))
  const y = Math.min(0, Math.max(height - h, (height - h) * 0.2))

  const plate = (img: HTMLImageElement | undefined, alpha: number) => {
    if (!img || alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.drawImage(img, x, y, w, h)
  }
  const strip = (i: number, alpha: number) => {
    const img = strips[i]
    if (!img || alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.drawImage(img, x + STRIP_BOX.x * w, y + STRIP_BOX.y * h, STRIP_BOX.w * w, STRIP_BOX.h * h)
  }

  let travel: number[] | undefined
  plate(bare, 1)
  if (t >= SEATED_AT && plates.fitted) {
    plate(plates.fitted, 1)
    travel = [0, 0]
  } else {
    const at = stripAt(t)
    const frame = at > 20 ? Math.round(at) : at
    const base = Math.floor(frame)
    strip(base, 1)
    strip(base + 1, frame - base)
    if (strips[base]) travel = LOGO_TRAVEL[base - LOGO_FIRST_STRIP]
  }
  for (const l of LIGHTS) plate(plates[l.plate], ease(ramp(t, l.from, l.to)))
  ctx.globalAlpha = 1
  if (travel && logo) {
    const ox = x + (travel[0] / 1920) * w
    const oy = y + (travel[1] / 1080) * h
    // Cover the old logo with the bare pelmet face just left of it.
    const [px, py, pw, ph] = [ox + OLD_LOGO.x * w, oy + OLD_LOGO.y * h, OLD_LOGO.w * w, OLD_LOGO.h * h]
    ctx.drawImage(ctx.canvas, px - pw, py, pw, ph, px, py, pw, ph)
    const lw = NEW_LOGO.w * w
    const lh = (lw * logo.height) / logo.width
    ctx.drawImage(logo, ox + NEW_LOGO.x * w - lw / 2, oy + NEW_LOGO.y * h - lh / 2, lw, lh)
  }
}

function ScrollFilm({ onSeated }: { onSeated: (seated: boolean) => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const redraw = useRef(() => {})
  const film = useRef<Film>({ plates: {}, strips: [] })
  const [caption, setCaption] = useState(0)

  useEffect(() => {
    let cancelled = false
    const next: Film = { plates: {}, strips: [] }
    film.current = next
    const load = async (src: string, store: (img: HTMLImageElement) => void) => {
      try {
        const img = await loadImage(src)
        // Decode up front so the first draw of a frame does not stall the scroll.
        await img.decode().catch(() => {})
        store(img)
        if (!cancelled) redraw.current()
      } catch (err) {
        console.error(err)
      }
    }
    void (async () => {
      void load('/logo-gold.png', (img) => (next.logo = img))
      await load(PLATES.bare, (img) => (next.plates.bare = img))
      if (cancelled) return
      for (const key of Object.keys(PLATES) as Plate[]) {
        if (key !== 'bare') void load(PLATES[key], (img) => (next.plates[key] = img))
      }
      for (let i = 0; i < STRIP_COUNT; i++) void load(STRIP_SRC(i), (img) => (next.strips[i] = img))
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useGSAP(
    () => {
      const canvas = canvasRef.current!
      const ctx = canvas.getContext('2d', { alpha: false })!
      const stacked = window.matchMedia(STACKED)
      const state = { t: 0 }
      const draw = () => drawFilm(ctx, film.current, state.t, stacked.matches)
      redraw.current = draw

      const observer = new ResizeObserver(() => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(canvas.clientWidth * dpr)
        canvas.height = Math.round(canvas.clientHeight * dpr)
        draw()
      })
      observer.observe(canvas)

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      gsap.to(state, {
        t: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: reduced ? true : 0.6,
        },
        onUpdate: () => {
          draw()
          setCaption(CAPTIONS.findLastIndex((c) => c.from <= state.t))
          onSeated(state.t >= SEATED_AT)
        },
      })
      return () => observer.disconnect()
    },
    { scope: sectionRef },
  )

  return (
    <section ref={sectionRef} className="film" aria-label="How TOPLY changes a room">
      <div className="film-pin">
        <canvas ref={canvasRef} className="film-canvas" />
        <div className="film-captions">
          {CAPTIONS.map((c, i) => {
            const Heading = i === 0 ? 'h1' : 'h2'
            return (
              <div key={c.from} className={`caption${i === caption ? ' is-on' : ''}${i < caption ? ' is-past' : ''}`}>
                <Heading>{c.title}</Heading>
                {c.body && <p>{c.body}</p>}
                {i === 0 && (
                  <a className="btn" href="#collections">
                    Explore TOPLY
                  </a>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ---------- sections ---------- */

function Bar({ hung, finish }: { hung: boolean; finish: Finish }) {
  return (
    <header className={`bar${hung ? ' is-hung' : ''}`} data-tone={hung ? finish.tone : 'light'}>
      <div className="bar-pelmet" aria-hidden="true">
        <div className="bar-face" style={{ background: swatch(finish) }} />
      </div>
      <a href="#top" className="bar-logo">
        <img src="/logo-big.png" alt="TOPLY, back to top" width="2170" height="725" />
        <sup className="tm" aria-hidden="true">™</sup>
      </a>
      <nav aria-label="Main">
        <a href="#collections">Collections</a>
        <a href="#finishes">Materials &amp; Colours</a>
        <a href="#live-look">Live Look</a>
        <a href="#invite" className="bar-invite">
          Invite TOPLY
        </a>
      </nav>
    </header>
  )
}

function Collections({ design, onDesign }: { design: Design; onDesign: (d: Design) => void }) {
  return (
    <section id="collections" className="collections" aria-labelledby="collections-title">
      <h2 id="collections-title">Collections</h2>
      <div className="panels">
        {DESIGNS.map((d) => (
          <article key={d.id} className={`panel${d === design ? ' is-open' : ''}`}>
            <img src={`/renders/room-${d.id}.webp`} alt={`${d.name} pelmet above full-length curtains`} loading="lazy" />
            <button type="button" className="panel-pick" aria-pressed={d === design} onClick={() => onDesign(d)}>
              <span>{d.name}</span>
            </button>
            <div className="panel-more">
              <p>{d.line}</p>
              <a href="#finishes" aria-label={`View finishes for ${d.name}`} onClick={() => onDesign(d)}>
                View finishes
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function BeforeAfter() {
  const [split, setSplit] = useState(50)
  return (
    <section id="before-after" className="before-after" aria-labelledby="before-after-title">
      <h2 id="before-after-title">Before &amp; After</h2>
      <div className="compare">
        <img src="/renders/ba-after.webp" alt="The same room, warm and sunlit, with a curved walnut TOPLY pelmet" loading="lazy" />
        <img
          src="/renders/ba-before.webp"
          alt="A grey, flat room with a bare curtain rod"
          loading="lazy"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        />
        <span className="compare-line" style={{ left: `${split}%` }} aria-hidden="true" />
        <span className="compare-tag" style={{ opacity: Number(split > 14) }}>
          Before
        </span>
        <span className="compare-tag" style={{ opacity: Number(split < 82) }}>
          With TOPLY
        </span>
        <input
          type="range"
          min="0"
          max="100"
          step="0.5"
          value={split}
          aria-label="Slide between before and with TOPLY"
          onChange={(e) => setSplit(Number(e.target.value))}
        />
      </div>
    </section>
  )
}

type Choice = { design: Design; finish: Finish }

function Finishes({
  design,
  finish,
  onDesign,
  onFinish,
}: Choice & { onDesign: (d: Design) => void; onFinish: (f: Finish) => void }) {
  const src = finishImage(design, finish)
  // The previous render stays underneath while the next one fades in.
  const [shown, setShown] = useState(src)
  const label = `${design.name} in ${finish.name}`
  return (
    <section id="finishes" className="finishes" aria-labelledby="finishes-title">
      <div className="finish-stage">
        <img src={shown} alt="" loading="lazy" />
        {src !== shown && (
          <img
            key={src}
            src={src}
            alt=""
            className="is-arriving"
            onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
            onAnimationEnd={() => setShown(src)}
          />
        )}
        <span className="sr-only" role="img" aria-label={`Close view of ${label}`} />
      </div>
      <div className="finish-body">
        <div className="finish-title">
          <h2 id="finishes-title">Materials &amp; Colours</h2>
          <p>Find a finish that suits your home.</p>
        </div>
        <div className="finish-controls">
          <fieldset className="swatches">
            <legend className="sr-only">Finish</legend>
            {FINISHES.map((f) => (
              <label key={f.id}>
                <input type="radio" name="finish" className="sr-only" checked={f === finish} onChange={() => onFinish(f)} />
                <span className="swatch" style={{ background: swatch(f) }} />
                {f.name}
              </label>
            ))}
          </fieldset>
          <fieldset className="designs">
            <legend className="sr-only">Collection</legend>
            {DESIGNS.map((d) => (
              <label key={d.id}>
                <input type="radio" name="design" className="sr-only" checked={d === design} onChange={() => onDesign(d)} />
                <span>
                  <svg viewBox="0 0 64 20" aria-hidden="true">
                    <path d={d.shape} />
                  </svg>
                  {d.name}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="finish-choice" aria-live="polite">
            {label}
          </p>
        </div>
      </div>
    </section>
  )
}

const TABLET_WIDTH = 48
const TABLET_MAX = 52

function LiveLook() {
  const [x, setX] = useState(34)
  return (
    <section id="live-look" className="live-look" aria-labelledby="live-look-title">
      <div className="live-copy">
        <h2 id="live-look-title">Live Look</h2>
        <p>See TOPLY on your own windows during your home consultation.</p>
        <a href="/measure">Try it now with a photo</a>
      </div>
      <div className="live-view">
        <div className="live-room" style={{ '--x': `${x}cqw` } as CSSProperties}>
          <img src={PLATES.bare} alt="A room with a bare curtain rod" loading="lazy" />
          <div className="tablet">
            <img src={PLATES.sun} alt="The same window on a tablet, with a TOPLY pelmet in place" loading="lazy" />
          </div>
          <input
            type="range"
            min="0"
            max={TABLET_MAX}
            step="0.5"
            value={x}
            aria-label="Move the tablet across the room"
            onChange={(e) => setX(Number(e.target.value))}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return
              const box = e.currentTarget.getBoundingClientRect()
              const at = ((e.clientX - box.left) / box.width) * 100
              setX(Math.min(TABLET_MAX, Math.max(0, at - TABLET_WIDTH / 2)))
            }}
          />
        </div>
      </div>
    </section>
  )
}

const QUESTIONS = [
  { q: 'Will it fit my window?', a: 'TOPLY suits a range of windows and curtain setups, and is made to measure. We confirm yours at home.' },
  { q: 'Can I keep my curtain rod?', a: 'Often, yes. It depends on the rod, its brackets and the space around them.' },
  { q: 'How long does it take to install?', a: 'About 15 minutes a window, depending on its size and the wall.' },
]

function Questions() {
  return (
    <section id="questions" className="questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Good to know</h2>
      <div>
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} name="questions">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

type Invitation = Record<'name' | 'mobile' | 'locality' | 'home' | 'design' | 'finish', string>
type InviteStatus = 'idle' | 'sending' | 'sent' | 'not-connected' | 'failed'

// TODO: no lead endpoint yet. Post the invitation here and return 'sent' only once it is accepted.
async function sendInvitation(_invitation: Invitation): Promise<InviteStatus> {
  return 'not-connected'
}

const HOMES = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Other']
const STATUS_TEXT: Record<InviteStatus, string> = {
  idle: '',
  sending: 'Sending your invitation.',
  sent: 'Invitation sent. We will be in touch to arrange a time.',
  'not-connected': 'This form is not connected yet, so nothing was sent.',
  failed: 'Your invitation did not go through. Check your connection and try again.',
}

function Invite({ design, finish }: Choice) {
  const [status, setStatus] = useState<InviteStatus>('idle')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const field = (key: string) => String(data.get(key) ?? '').trim()
    setStatus('sending')
    try {
      const result = await sendInvitation({
        name: field('name'),
        mobile: field('mobile'),
        locality: field('locality'),
        home: field('home'),
        design: design.name,
        finish: finish.name,
      })
      setStatus(result)
      if (result === 'sent') form.reset()
    } catch (err) {
      console.error(err)
      setStatus('failed')
    }
  }

  return (
    <section id="invite" className="invite" aria-labelledby="invite-title">
      <img className="invite-room" src={finishImage(design, finish)} alt="" loading="lazy" />
      <form onSubmit={submit}>
        <h2 id="invite-title">TOPLY at Home</h2>
        <p>Explore collections, experience materials and find the right TOPLY for your windows.</p>
        <label>
          Your name
          <input name="name" autoComplete="name" required />
        </label>
        <label>
          Mobile number
          <input name="mobile" type="tel" autoComplete="tel" required pattern="[0-9+ ]{10,16}" title="Enter at least 10 digits" />
        </label>
        <label>
          Apartment or locality
          <input name="locality" autoComplete="address-level3" required />
        </label>
        <label>
          Home type
          <select name="home" defaultValue="2 BHK">
            {HOMES.map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
        <p className="invite-choice">
          {design.name} in {finish.name}. <a href="#finishes">Change</a>
        </p>
        <button className="btn" disabled={status === 'sending'}>
          Invite TOPLY
        </button>
        <p className="invite-status" role="status">
          {STATUS_TEXT[status]}
        </p>
      </form>
    </section>
  )
}

export default function Landing() {
  const [hung, setHung] = useState(false)
  const [design, setDesign] = useState(DESIGNS[0])
  const [finish, setFinish] = useState(FINISHES[0])

  return (
    <div id="top" className="landing">
      <Bar hung={hung} finish={finish} />
      <main>
        <ScrollFilm onSeated={setHung} />
        <section className="detail" aria-labelledby="detail-title">
          <img src="/renders/detail-aurora-walnut.webp" alt="The curved end of a walnut TOPLY pelmet above a linen curtain" />
          <div>
            <h2 id="detail-title">Only fabric and light.</h2>
            <p>Made to measure. Professionally installed.</p>
          </div>
        </section>
        <Collections design={design} onDesign={setDesign} />
        <BeforeAfter />
        <Finishes design={design} finish={finish} onDesign={setDesign} onFinish={setFinish} />
        <LiveLook />
        <Questions />
        <Invite design={design} finish={finish} />
      </main>
      <footer className="foot">
        <span className="foot-logo">
          <img src="/logo-big.png" alt="TOPLY" width="2170" height="725" />
          <sup className="tm" aria-hidden="true">™</sup>
        </span>
        <p>The final touch.</p>
        <nav className="foot-social" aria-label="Social media">
          <a href="https://www.facebook.com/profile.php?id=61584665626379" target="_blank" rel="noreferrer" aria-label="TOPLY on Facebook">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.86.24-1.45 1.48-1.45h1.58V4.36a21 21 0 0 0-2.3-.12c-2.28 0-3.84 1.39-3.84 3.95v2.2H7.840v3h2.58V21z" /></svg>
          </a>
          <a href="https://www.instagram.com/toplystyle/" target="_blank" rel="noreferrer" aria-label="TOPLY on Instagram">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" /></svg>
          </a>
        </nav>
        <p>© 2026 A brand by Form &amp; Finish Private Limited. Product images are illustrative.</p>
      </footer>
    </div>
  )
}
