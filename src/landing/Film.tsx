import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { loadImage } from '../lib/media'
import { CHAPTERS, FITTING, LIGHTING, PLATES, PELMET_STRIP, SEATED, STRIP, STRIP_COUNT, stripSrc, WINDOW_X } from '../lib/sequence'

gsap.registerPlugin(ScrollTrigger, useGSAP)

type Reel = {
  plates: Partial<Record<keyof typeof PLATES, HTMLImageElement>>
  strips: (HTMLImageElement | undefined)[]
}

// Same query as the stacked film layout in landing.css.
const STACKED = '(max-width: 860px), (max-aspect-ratio: 6/5)'

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const share = (t: number, from: number, to: number) => clamp((t - from) / (to - from))
const smooth = (n: number) => n * n * (3 - 2 * n)

/** Which strip shows at time `t`. Fractions fall between two strips. */
function stripAt(t: number) {
  const next = FITTING.findIndex(([time]) => time >= t)
  if (next === 0) return -1
  if (next < 0) return STRIP_COUNT - 1
  const [t0, s0] = FITTING[next - 1]
  const [t1, s1] = FITTING[next]
  return s0 + (s1 - s0) * share(t, t0, t1)
}

function drawFilm(ctx: CanvasRenderingContext2D, { plates, strips }: Reel, t: number, stacked: boolean) {
  const { width: w, height: h } = ctx.canvas
  const base = plates.bare
  if (!base) return

  // Cover the canvas, keep the window in view, and lean in while the pelmet is fitted.
  const lean = stacked ? 0 : 0.16 * smooth(share(t, 0.04, 0.3)) * (1 - smooth(share(t, 0.76, 0.98)))
  const scale = Math.max(w / base.width, h / base.height) * (1 + lean)
  const dw = base.width * scale
  const dh = base.height * scale
  const anchor = stacked ? 0.5 : 0.62
  const x = Math.min(0, Math.max(w - dw, w * anchor - dw * WINDOW_X))
  const y = Math.min(0, Math.max(h - dh, (h - dh) * 0.2))

  const plate = (img: HTMLImageElement | undefined, alpha: number) => {
    if (!img || alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.drawImage(img, x, y, dw, dh)
  }
  const strip = (index: number, alpha: number) => {
    const img = strips[index]
    if (!img || alpha <= 0) return
    ctx.globalAlpha = alpha
    ctx.drawImage(img, x + STRIP.x * dw, y + STRIP.y * dh, STRIP.w * dw, STRIP.h * dh)
  }

  plate(base, 1)
  if (t >= SEATED && plates.fitted) {
    plate(plates.fitted, 1)
  } else {
    // Blending two strips of the moving pelmet shows its edges twice, so it steps from one to the next.
    const drift = stripAt(t)
    const at = drift > PELMET_STRIP ? Math.round(drift) : drift
    const under = Math.floor(at)
    strip(under, 1)
    strip(under + 1, at - under)
  }
  for (const step of LIGHTING) plate(plates[step.plate], smooth(share(t, step.from, step.to)))
  ctx.globalAlpha = 1
}

export default function Film({ onSeated }: { onSeated: (seated: boolean) => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const redrawRef = useRef<() => void>(() => {})
  const reelRef = useRef<Reel>({ plates: {}, strips: [] })
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    let cancelled = false
    const reel: Reel = { plates: {}, strips: [] }
    reelRef.current = reel
    const load = async (src: string, keep: (img: HTMLImageElement) => void) => {
      try {
        keep(await loadImage(src))
        if (!cancelled) redrawRef.current()
      } catch (err) {
        console.error(err) // the film carries on with the pictures it has
      }
    }
    const start = async () => {
      await load(PLATES.bare, (img) => (reel.plates.bare = img))
      for (const name of Object.keys(PLATES) as (keyof typeof PLATES)[]) {
        if (!cancelled && name !== 'bare') void load(PLATES[name], (img) => (reel.plates[name] = img))
      }
      for (let i = 0; i < STRIP_COUNT && !cancelled; i++) void load(stripSrc(i), (img) => (reel.strips[i] = img))
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [])

  useGSAP(
    () => {
      const canvas = canvasRef.current!
      const ctx = canvas.getContext('2d', { alpha: false })!
      const stacked = window.matchMedia(STACKED)
      const film = { t: 0 }
      const draw = () => drawFilm(ctx, reelRef.current, film.t, stacked.matches)
      redrawRef.current = draw

      const observer = new ResizeObserver(() => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(canvas.clientWidth * dpr)
        canvas.height = Math.round(canvas.clientHeight * dpr)
        draw()
      })
      observer.observe(canvas)

      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      gsap.to(film, {
        t: 1,
        ease: 'none',
        scrollTrigger: { trigger: sectionRef.current, start: 'top top', end: 'bottom bottom', scrub: still ? true : 0.6 },
        onUpdate: () => {
          draw()
          setChapter(CHAPTERS.findLastIndex((c) => c.from <= film.t))
          onSeated(film.t >= SEATED)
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
          {CHAPTERS.map((c, i) => {
            const Title = i === 0 ? 'h1' : 'h2'
            return (
              <div key={c.from} className={`caption${i === chapter ? ' is-on' : ''}${i < chapter ? ' is-past' : ''}`}>
                <Title>{c.title}</Title>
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
