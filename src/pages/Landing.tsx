import { useEffect, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'
import { loadImage } from '../lib/media'
import { CHAPTERS, DEFAULT_OPTION, FRAME_COUNT, FRAME_SRC } from '../lib/sequence'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const isMobile = () => window.matchMedia('(max-width: 860px)').matches

async function loadFrames(option: string, onProgress: (progress: number) => void) {
  const frames = new Array<HTMLImageElement>(FRAME_COUNT)
  const queue = Array.from({ length: FRAME_COUNT }, (_, i) => i)
  let loaded = 0
  const workers = Array.from({ length: isMobile() ? 4 : 8 }, async () => {
    while (queue.length) {
      const i = queue.shift()!
      frames[i] = await loadImage(FRAME_SRC(i, option))
      onProgress(++loaded / FRAME_COUNT)
    }
  })
  await Promise.all(workers)
  return frames
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const ratio = img.width / img.height
  let dw = w
  let dh = w / ratio
  if (ratio > w / h) {
    dh = h
    dw = h * ratio
  }
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

export default function Landing({ option = DEFAULT_OPTION }: { option?: string }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)
  const framesRef = useRef<HTMLImageElement[]>([])
  const chaptersRef = useRef<(HTMLElement | null)[]>([])
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    setReady(false)
    setProgress(0)
    framesRef.current = []
    loadFrames(option, (p) => !cancelled && setProgress(p))
      .then((frames) => {
        if (cancelled) return
        framesRef.current = frames
        setReady(true)
      })
      .catch(console.error)
    return () => {
      cancelled = true
    }
  }, [option])

  useEffect(() => {
    if (!ready || !window.location.hash) return
    const target = document.querySelector(window.location.hash)
    if (target instanceof HTMLElement) {
      target.scrollIntoView()
      requestAnimationFrame(() => ScrollTrigger.refresh())
    }
  }, [ready])

  useGSAP(
    () => {
      const canvas = canvasRef.current
      const section = sectionRef.current
      if (!ready || !canvas || !section) return

      const ctx = canvas.getContext('2d', { alpha: false })!
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      let current = -1

      const resize = () => {
        const { clientWidth: w, clientHeight: h } = canvas
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const img = framesRef.current[Math.max(current, 0)]
        if (img) drawCover(ctx, img, w, h)
      }
      const render = (i: number) => {
        const img = framesRef.current[i]
        if (!img || i === current) return
        current = i
        drawCover(ctx, img, canvas.clientWidth, canvas.clientHeight)
        if (progressRef.current) {
          progressRef.current.style.transform = `scaleY(${i / (FRAME_COUNT - 1)})`
        }
      }
      resize()
      render(0)

      const mobile = isMobile()
      let lenis: Lenis | undefined
      let tick: ((time: number) => void) | undefined
      if (window.matchMedia('(pointer: fine)').matches && !mobile) {
        const smooth = new Lenis({ lerp: 0.07, smoothWheel: true, anchors: true })
        smooth.on('scroll', ScrollTrigger.update)
        tick = (time) => smooth.raf(time * 1000)
        gsap.ticker.add(tick)
        gsap.ticker.lagSmoothing(0)
        lenis = smooth
      }

      // Frame scrub + chapter captions, all driven by one scrubbed timeline.
      const chapters = chaptersRef.current.filter((el): el is HTMLElement => !!el)
      gsap.set(chapters, { autoAlpha: 0, y: mobile ? 24 : 52, filter: 'blur(8px)' })
      if ((CHAPTERS[0]?.frame ?? 1) <= 1 && chapters[0]) {
        gsap.set(chapters[0], { autoAlpha: 1, y: 0, filter: 'blur(0px)' })
      }

      const state = { frame: 0 }
      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.85 },
      })
      tl.to(state, { frame: FRAME_COUNT - 1, duration: 1, ease: 'none', onUpdate: () => render(Math.round(state.frame)) }, 0)

      CHAPTERS.forEach((chapter, i) => {
        const el = chapters[i]
        if (!el) return
        const at = (Math.max(chapter.frame, 1) - 1) / (FRAME_COUNT - 1)
        const rise = mobile ? 22 : 44
        if (i === 0) {
          if (chapter.frame > 1) {
            tl.fromTo(el, { autoAlpha: 0, y: rise, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.12 }, at)
          }
          return
        }
        const prev = chapters[i - 1]
        if (prev) {
          tl.to(prev, { autoAlpha: 0, y: mobile ? -18 : -36, filter: 'blur(10px)', duration: 0.14 }, Math.max(at - 0.03, 0))
        }
        tl.fromTo(el, { autoAlpha: 0, y: rise, filter: 'blur(10px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.16 }, at)
      })

      const root = rootRef.current
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (root && !reducedMotion) {
        const about = root.querySelector<HTMLElement>('#about')
        const compare = root.querySelector<HTMLElement>('#compare')
        const styles = root.querySelector<HTMLElement>('#styles')
        const faq = root.querySelector<HTMLElement>('#faq')
        const contact = root.querySelector<HTMLElement>('#contact')
        const footer = root.querySelector<HTMLElement>('.site-footer')
        const veil = root.querySelector('.sequence-veil')
        const copy = root.querySelector('.copy-column')
        const rise = mobile ? 24 : 44
        const blur = mobile ? 'blur(0px)' : 'blur(12px)'
        const duration = mobile ? 0.75 : 1.15

        const inView = (el: Element, ratio = 0.88) => el.getBoundingClientRect().top < window.innerHeight * ratio

        const drawRule = (sectionEl: HTMLElement) => {
          const rule = sectionEl.querySelector('.section-rule')
          if (!rule) return
          if (inView(sectionEl)) return void gsap.set(rule, { scaleX: 1 })
          gsap.fromTo(rule, { scaleX: 0 }, {
            scaleX: 1,
            duration: mobile ? 0.8 : 1.2,
            ease: 'power2.inOut',
            scrollTrigger: { trigger: sectionEl, start: 'top 86%', once: true },
          })
        }

        type RevealOptions = { y?: number; start?: string; duration?: number; stagger?: number }
        const reveal = (sectionEl: HTMLElement, targets: NodeListOf<Element>, opts: RevealOptions = {}) => {
          const els = Array.from(targets)
          if (!els.length) return
          if (inView(sectionEl)) return void gsap.set(els, { autoAlpha: 1, y: 0, filter: 'none' })
          gsap.set(els, { autoAlpha: 0, y: opts.y ?? rise, filter: blur })
          ScrollTrigger.create({
            trigger: sectionEl,
            start: opts.start ?? 'top 78%',
            once: true,
            onEnter: () =>
              gsap.to(els, {
                autoAlpha: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: opts.duration ?? duration,
                stagger: opts.stagger ?? 0.12,
                ease: 'power3.out',
                overwrite: 'auto',
                onComplete: () => void gsap.set(els, { clearProps: 'filter' }),
              }),
          })
        }

        if (about) {
          gsap.fromTo(canvas, { scale: 1 }, {
            scale: mobile ? 1.04 : 1.08,
            ease: 'none',
            scrollTrigger: { trigger: about, start: 'top bottom', end: 'top top', scrub: 0.7 },
          })
          if (veil) {
            gsap.to(veil, { opacity: 1, ease: 'none', scrollTrigger: { trigger: about, start: 'top bottom', end: 'top 42%', scrub: 0.45 } })
          }
          if (copy) {
            gsap.to(copy, { autoAlpha: 0, y: mobile ? -12 : -28, ease: 'none', scrollTrigger: { trigger: about, start: 'top 92%', end: 'top 58%', scrub: true } })
          }
          drawRule(about)
          reveal(about, about.querySelectorAll('.outro-logo, h2, p'))
        }

        if (compare) {
          const copyEls = compare.querySelectorAll('.compare-copy > *')
          const slider = compare.querySelector('.compare')
          drawRule(compare)
          if (inView(compare)) {
            gsap.set(copyEls, { autoAlpha: 1, y: 0, filter: 'none' })
            if (slider) gsap.set(slider, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1 })
          } else {
            gsap.set(copyEls, { autoAlpha: 0, y: rise, filter: blur })
            if (slider) gsap.set(slider, { clipPath: mobile ? 'inset(18% 0% 18% 0%)' : 'inset(0 46% 0 46%)', scale: 1.06 })
            ScrollTrigger.create({
              trigger: compare,
              start: 'top 76%',
              once: true,
              onEnter: () => {
                const intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
                intro.to(copyEls, {
                  autoAlpha: 1,
                  y: 0,
                  filter: 'blur(0px)',
                  duration,
                  stagger: 0.1,
                  onComplete: () => void gsap.set(copyEls, { clearProps: 'filter' }),
                })
                if (slider) {
                  intro.to(slider, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: mobile ? 0.9 : 1.35, ease: 'power3.inOut' }, '-=0.45')
                }
              },
            })
          }
        }

        if (styles) {
          drawRule(styles)
          reveal(styles, styles.querySelectorAll('.styles-panel > *, .styles-hero, .styles-thumbs'), { stagger: 0.08 })
        }

        if (faq) {
          const items = faq.querySelectorAll('.faq-item')
          drawRule(faq)
          reveal(faq, faq.querySelectorAll('.faq-copy > *'), { stagger: 0.1 })
          if (items.length) {
            if (inView(faq, 0.72)) {
              gsap.set(items, { autoAlpha: 1, y: 0, filter: 'none' })
            } else {
              gsap.set(items, { autoAlpha: 0, y: mobile ? 18 : 28, filter: blur })
              ScrollTrigger.batch(items, {
                start: 'top 90%',
                once: true,
                interval: 0.12,
                batchMax: 4,
                onEnter: (batch) =>
                  gsap.to(batch, {
                    autoAlpha: 1,
                    y: 0,
                    filter: 'blur(0px)',
                    duration: mobile ? 0.55 : 0.8,
                    stagger: mobile ? 0.05 : 0.08,
                    ease: 'power3.out',
                    overwrite: 'auto',
                    onComplete: () => void gsap.set(batch, { clearProps: 'filter' }),
                  }),
              })
            }
          }
        }

        if (contact) {
          drawRule(contact)
          reveal(contact, contact.querySelectorAll('.outro-logo, h3, button'))
        }

        if (footer) {
          drawRule(footer)
          reveal(footer, footer.querySelectorAll('.footer-row, .footer-copy'), { y: 20, stagger: 0.08, start: 'top 96%', duration: 0.8 })
        }
      }

      window.addEventListener('resize', resize)
      window.visualViewport?.addEventListener('resize', resize)
      return () => {
        window.removeEventListener('resize', resize)
        window.visualViewport?.removeEventListener('resize', resize)
        if (tick) gsap.ticker.remove(tick)
        lenis?.destroy()
        ScrollTrigger.getAll().forEach((trigger) => trigger.kill())
      }
    },
    { dependencies: [ready], scope: rootRef },
  )

  return (
    <div ref={rootRef} id="top" className="landing">
      {!ready && (
        <div className="loader" aria-live="polite">
          <img src="/logo-big.png" alt="TOPLY" className="loader-logo" />
          <div className="loader-track">
            <span className="loader-fill" style={{ transform: `scaleX(${progress})` }} />
          </div>
          <p className="loader-meta">Loading {Math.round(progress * 100)}%</p>
        </div>
      )}

      <section ref={sectionRef} className="sequence-section" style={{ height: `calc(100dvh + ${4 * FRAME_COUNT}dvh)` }}>
        <div className="sequence-pin">
          <canvas ref={canvasRef} className="sequence-canvas" />
          <div className="sequence-veil" aria-hidden="true" />
          <header className="topbar">
            <img src="/logo-big.png" alt="TOPLY" className="logo" />
            <a href="/measure" className="chapter-cta topbar-cta">
              Book a Measurement
            </a>
          </header>
          <div className="progress-rail" aria-hidden="true">
            <span ref={progressRef} className="progress-fill" />
          </div>
          <div className="copy-column">
            {CHAPTERS.map((chapter, i) => (
              <article
                key={chapter.title}
                className="chapter"
                ref={(el) => {
                  chaptersRef.current[i] = el
                }}
              >
                <h1 className="chapter-title">{chapter.title}</h1>
                <p className="chapter-body">{chapter.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="outro">
        <span className="section-rule" aria-hidden="true" />
        <div className="outro-inner">
          <img src="/logo-big.png" alt="TOPLY" className="outro-logo" />
          <br />
          <h2>Installed in About 15 Minutes.</h2>
          <p>No Dust. No Mess.</p>
        </div>
      </section>

      <section id="compare" className="compare-section">
        <span className="section-rule" aria-hidden="true" />
        <div className="compare-copy">
          <p className="chapter-kicker">Before / After</p>
          <h2>See the difference.</h2>
        </div>
        <Compare beforeSrc={FRAME_SRC(0, option)} afterSrc={FRAME_SRC(FRAME_COUNT - 1, option)} />
      </section>

      <PelmetStyles />

      <section id="contact" className="outro">
        <span className="section-rule" aria-hidden="true" />
        <div className="outro-inner">
          <img src="/logo-big.png" alt="TOPLY" className="outro-logo" />
          <br />
          <h3>A new perspective on the modern window. </h3>
          <br />
          <button type="button" className="chapter-cta-dark" onClick={() => window.location.assign('/measure')}>
            Book a Measurement
          </button>
        </div>
      </section>

      <Faq />
      <Footer />
    </div>
  )
}

function Compare({ beforeSrc, afterSrc }: { beforeSrc: string; afterSrc: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(50)

  const moveTo = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    if (rect?.width) setPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)))
  }

  return (
    <div
      ref={ref}
      className="compare"
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        moveTo(e.clientX)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) moveTo(e.clientX)
      }}
    >
      <img className="compare-img" src={afterSrc} alt="Window after TOPLY" draggable={false} />
      <img
        className="compare-img compare-before"
        src={beforeSrc}
        alt="Window before TOPLY"
        draggable={false}
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />
      <div className="compare-bar" style={{ left: `${pos}%` }}>
        <span className="compare-knob" aria-hidden="true" />
      </div>
      <span className="compare-label compare-label-before">Before</span>
      <span className="compare-label compare-label-after">After</span>
      <input
        type="range"
        className="compare-range"
        min="0"
        max="100"
        value={pos}
        aria-label="Compare before and after"
        onChange={(e) => setPos(Number(e.target.value))}
      />
    </div>
  )
}

const STYLES = [
  { id: 'linear-edge', name: 'Classic', kicker: 'Clean & timeless', src: '/pelmet-styles/linear-edge.webp' },
  { id: 'curved-edge', name: 'Curved', kicker: 'Soft & elegant', src: '/pelmet-styles/curved-edge.webp' },
]

const FINISHES = [
  { id: 'white', name: 'White', color: '#f3eee6' },
  { id: 'natural-teak', name: 'Natural Teak', color: '#b08958' },
  { id: 'matte-black', name: 'Matte Black', color: '#1a1a1a' },
]

function PelmetStyles() {
  const [styleId, setStyleId] = useState(STYLES[0].id)
  const [finishId, setFinishId] = useState(FINISHES[0].id)
  const active = STYLES.find((s) => s.id === styleId) ?? STYLES[0]

  return (
    <section id="styles" className="styles-section">
      <span className="section-rule" aria-hidden="true" />
      <div className="styles-layout">
        <div className="styles-panel">
          <h2>Choose Your Pelmet Style</h2>
          <p className="styles-lede">Find the perfect look for your space. Same premium quality, different styles.</p>
          <div className="style-list" role="radiogroup" aria-label="Pelmet style">
            {STYLES.map((style) => {
              const selected = style.id === styleId
              return (
                <button
                  key={style.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`style-card${selected ? ' is-active' : ''}`}
                  onClick={() => setStyleId(style.id)}
                >
                  <img src={style.src} alt="" />
                  <span>
                    <strong>{style.name}</strong>
                    <em>{style.kicker}</em>
                  </span>
                  <i className="style-radio" aria-hidden="true" />
                </button>
              )
            })}
          </div>
          <p className="styles-finish-label">Select Finish</p>
          <div className="finish-list" role="radiogroup" aria-label="Pelmet finish">
            {FINISHES.map((finish) => {
              const selected = finish.id === finishId
              return (
                <button
                  key={finish.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`finish-swatch${selected ? ' is-active' : ''}`}
                  onClick={() => setFinishId(finish.id)}
                >
                  <span className="finish-dot" style={{ background: finish.color }} />
                  {finish.name}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className="chapter-cta-dark styles-cta"
            onClick={() => window.location.assign(`/measure?style=${active.id}&finish=${finishId}`)}
          >
            View in Your Space
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="styles-stage">
          <div className="styles-hero">
            <img src={active.src} alt={`${active.name} pelmet`} />
          </div>
          <div className="styles-thumbs">
            {STYLES.map((style) => (
              <button
                key={style.id}
                type="button"
                className={`styles-thumb${style.id === styleId ? ' is-active' : ''}`}
                onClick={() => setStyleId(style.id)}
              >
                <img src={style.src} alt="" />
                <span>{style.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

const BOOK = <a href="/measure">Book a Measurement</a>

const FAQS: { question: string; answer: ReactNode }[] = [
  {
    question: 'What is TOPLY?',
    answer: (
      <p>
        TOPLY is a premium pelmet system designed to give your windows a clean, finished look. It conceals the curtain rod
        and mounting hardware behind a beautifully designed front panel, creating a more refined and seamless window
        experience.
      </p>
    ),
  },
  {
    question: 'Why do I need a pelmet?',
    answer: (
      <p>
        A curtain rod and visible brackets can sometimes make a beautiful room feel unfinished. TOPLY hides the hardware
        and adds a clean architectural finish, helping your curtains become part of the room rather than just a fixture.
      </p>
    ),
  },
  {
    question: 'How long does TOPLY take to install?',
    answer: (
      <p>
        TOPLY is designed for a quick and convenient installation, with installation taking approximately 15 minutes,
        depending on the window and installation conditions.
      </p>
    ),
  },
  {
    question: 'Will installation create dust or mess?',
    answer: (
      <p>
        TOPLY is designed with a clean, hassle-free installation experience in mind. Our goal is to get your window
        looking beautiful without the disruption of a traditional installation.
      </p>
    ),
  },
  {
    question: 'Can TOPLY be installed over my existing curtain rod?',
    answer: (
      <>
        <p>
          TOPLY is designed to work with a curtain rod and mounting setup. Whether your existing setup is compatible
          depends on the window dimensions, rod, brackets, and installation requirements.
        </p>
        <p>{BOOK} so our team can assess your window and recommend the right setup.</p>
      </>
    ),
  },
  {
    question: 'What finishes are available?',
    answer: (
      <>
        <p>TOPLY is available in many curated finishes:</p>
        <ul>
          <li>White Linear Edge</li>
          <li>Natural Teak Linear Edge</li>
          <li>Matte Black Linear Edge</li>
          <li>Wooden Linear Edge</li>
          <li>White Curved Edge</li>
          <li>Natural Teak Curved Edge</li>
          <li>Matte Black Curved Edge</li>
          <li>Wooden Curved Edge</li>
        </ul>
        <p>Choose the finish that complements your interiors and makes the window feel like part of the design.</p>
      </>
    ),
  },
  {
    question: 'Can I choose a finish that matches my room?',
    answer: (
      <>
        <p>
          Absolutely. TOPLY is designed to complement different interior styles, from calm, minimal spaces to warm,
          natural and contemporary interiors.
        </p>
        <p>Our White, Natural Teak, and Matte Black finishes give you the freedom to choose the look that feels right for your home.</p>
      </>
    ),
  },
  {
    question: 'How do I clean and maintain TOPLY?',
    answer: (
      <>
        <p>
          TOPLY is designed for easy maintenance. Regular gentle dusting and cleaning with a suitable soft cloth should
          help keep the surface looking neat.
        </p>
        <p>Avoid harsh chemicals or abrasive cleaning materials. Follow the care instructions provided with your product.</p>
      </>
    ),
  },
  {
    question: 'How do I know which TOPLY size is right for my window?',
    answer: (
      <>
        <p>
          Every window is different. The right size depends on your window dimensions, curtain arrangement, rod
          placement, and the desired finished look.
        </p>
        <p>{BOOK} and let our team help determine the appropriate TOPLY configuration for your window.</p>
      </>
    ),
  },
  {
    question: 'How do I book a measurement?',
    answer: (
      <>
        <p>Simply click {BOOK} on our website.</p>
        <p>Our team will guide you through the next steps and help you find the right TOPLY solution for your window.</p>
      </>
    ),
  },
  {
    question: 'Is TOPLY suitable for every type of window?',
    answer: (
      <>
        <p>
          TOPLY is designed for a range of window and curtain setups. Suitability depends on your window dimensions,
          existing hardware, and installation conditions.
        </p>
        <p>The best way to confirm compatibility is through a measurement and assessment.</p>
      </>
    ),
  },
  {
    question: 'What makes TOPLY different?',
    answer: (
      <>
        <p>TOPLY focuses on the detail that is often overlooked.</p>
        <p>
          Instead of leaving curtain rods and brackets exposed, TOPLY brings them together into a refined, finished
          system designed to make your room feel more complete.
        </p>
        <p className="faq-tagline">A more beautiful room starts here.</p>
      </>
    ),
  },
]

function Faq() {
  return (
    <section id="faq" className="faq-section">
      <span className="section-rule" aria-hidden="true" />
      <div className="faq-copy">
        <p className="chapter-kicker">FAQ</p>
        <h2>Frequently Asked Questions</h2>
        <p>Everything you need to know about TOPLY.</p>
      </div>
      <div className="faq-list">
        {FAQS.map((item, i) => (
          <details key={item.question} className="faq-item">
            <summary className="faq-question">
              <span className="faq-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="faq-q">{item.question}</span>
            </summary>
            <div className="faq-answer">{item.answer}</div>
          </details>
        ))}
      </div>
    </section>
  )
}

const SOCIALS = [
  ['Instagram', 'https://www.instagram.com/'],
  ['Facebook', 'https://www.facebook.com/'],
  ['YouTube', 'https://www.youtube.com/'],
  ['Linkedin', 'https://www.linkedin.com/'],
  ['X', 'https://x.com/'],
]

function Footer() {
  return (
    <footer className="site-footer">
      <span className="section-rule footer-rule" aria-hidden="true" />
      <div className="footer-row">
        <img src="/logo-big.png" alt="TOPLY" className="footer-logo" />
        <nav className="footer-nav" aria-label="Footer">
          <a href="#about">About</a>
          <a href="#faq">FAQ</a>
          <a href="#contact">Contact</a>
          {SOCIALS.map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer">
              {label}
            </a>
          ))}
        </nav>
      </div>
      <p className="footer-copy">© 2026 A brand by Form &amp; Finish Private Limited</p>
    </footer>
  )
}
