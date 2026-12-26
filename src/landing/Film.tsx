import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { loadImage } from '../lib/media'
import { CHAPTERS, FRAME_COUNT, FRAME_SRC, SEATED_FRAME, windowCentre } from '../lib/sequence'

gsap.registerPlugin(ScrollTrigger, useGSAP)

// Coarse passes first, so an early scroll already has frames to show.
const LOAD_ORDER = [...new Set([16, 8, 4, 2, 1].flatMap((step) => {
  const pass = []
  for (let i = 0; i < FRAME_COUNT; i += step) pass.push(i)
  return pass
}))]

function nearestLoaded(frames: (HTMLImageElement | undefined)[], index: number) {
  for (let d = 0; d < FRAME_COUNT; d++) {
    const img = frames[index - d] ?? frames[index + d]
    if (img) return img
  }
}

// Same query as the stacked film layout in landing.css.
const STACKED = '(max-width: 860px), (max-aspect-ratio: 6/5)'

/** Cover the canvas. Where the sides are cropped, hold the window at `anchor` (a share of the width). */
function drawFrame(ctx: CanvasRenderingContext2D, img: HTMLImageElement, index: number, w: number, h: number, anchor: number) {
  const sourceWidth = img.width - 8 // the film has a dark line down its right edge
  const scale = Math.max(w / sourceWidth, h / img.height)
  const dw = sourceWidth * scale
  const dh = img.height * scale
  const x = Math.min(0, Math.max(w - dw, w * anchor - dw * windowCentre(index)))
  ctx.drawImage(img, 0, 0, sourceWidth, img.height, x, (h - dh) * 0.15, dw, dh)
}

export default function Film({ option, onSeated }: { option: string; onSeated: (seated: boolean) => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const redrawRef = useRef<() => void>(() => {})
  const framesRef = useRef<(HTMLImageElement | undefined)[]>([])
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    let cancelled = false
    const frames: (HTMLImageElement | undefined)[] = new Array(FRAME_COUNT)
    framesRef.current = frames
    const queue = [...LOAD_ORDER]
    const worker = async () => {
      while (queue.length && !cancelled) {
        const i = queue.shift()!
        try {
          frames[i] = await loadImage(FRAME_SRC(i, option))
          if (!cancelled) redrawRef.current()
        } catch (err) {
          console.error(err) // a neighbouring frame is drawn instead
        }
      }
    }
    for (let i = 0; i < 6; i++) void worker()
    return () => {
      cancelled = true
    }
  }, [option])

  useGSAP(
    () => {
      const canvas = canvasRef.current!
      const ctx = canvas.getContext('2d', { alpha: false })!
      const stacked = window.matchMedia(STACKED)
      const state = { frame: 0 }
      let drawn: HTMLImageElement | undefined

      const draw = (force = false) => {
        const index = Math.round(state.frame)
        const img = nearestLoaded(framesRef.current, index)
        if (!img || (img === drawn && !force)) return
        drawn = img
        drawFrame(ctx, img, index, canvas.width, canvas.height, stacked.matches ? 0.5 : 0.66)
      }
      redrawRef.current = () => draw()

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(canvas.clientWidth * dpr)
        canvas.height = Math.round(canvas.clientHeight * dpr)
        draw(true)
      }
      const observer = new ResizeObserver(resize)
      observer.observe(canvas)

      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      gsap.to(state, {
        frame: FRAME_COUNT - 1,
        ease: 'none',
        scrollTrigger: { trigger: sectionRef.current, start: 'top top', end: 'bottom bottom', scrub: still ? true : 0.6 },
        onUpdate: () => {
          draw()
          const frame = state.frame + 1
          setChapter(CHAPTERS.findLastIndex((c) => c.frame <= frame))
          onSeated(frame >= SEATED_FRAME)
        },
      })
      return () => observer.disconnect()
    },
    { scope: sectionRef },
  )

  return (
    <section ref={sectionRef} className="film" aria-label="How TOPLY finishes a window">
      <div className="film-pin">
        <canvas ref={canvasRef} className="film-canvas" />
        <div className="film-captions">
          {CHAPTERS.map((c, i) => {
            const Title = i === 0 ? 'h1' : 'h2'
            return (
              <div key={c.frame} className={`caption${i === chapter ? ' is-on' : ''}${i < chapter ? ' is-past' : ''}`}>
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
