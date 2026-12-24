import { useEffect, useRef, useState } from 'react'
import { coverRect, createWindowTracker, detectWindow, mapPointToCover, type Pt } from '../lib/detect'
import { cameraErrorMessage, loadImage, openCamera } from '../lib/media'

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
const normalize = (a: Pt): Pt => {
  const len = Math.hypot(a.x, a.y)
  return len < 1e-4 ? { x: 0, y: -1 } : { x: a.x / len, y: a.y / len }
}

// Draw the source triangle (s0,s1,s2) of img into the destination triangle (d0,d1,d2) via an affine transform.
function drawTriangle(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  d0: Pt, d1: Pt, d2: Pt,
  s0: Pt, s1: Pt, s2: Pt,
) {
  const det = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y)
  if (Math.abs(det) < 1e-4) return
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(d0.x, d0.y)
  ctx.lineTo(d1.x, d1.y)
  ctx.lineTo(d2.x, d2.y)
  ctx.closePath()
  ctx.clip()
  const coef = (k: 'x' | 'y') => [
    (d0[k] * (s1.y - s2.y) + d1[k] * (s2.y - s0.y) + d2[k] * (s0.y - s1.y)) / det,
    (d0[k] * (s2.x - s1.x) + d1[k] * (s0.x - s2.x) + d2[k] * (s1.x - s0.x)) / det,
    (d0[k] * (s1.x * s2.y - s2.x * s1.y) + d1[k] * (s2.x * s0.y - s0.x * s2.y) + d2[k] * (s0.x * s1.y - s1.x * s0.y)) / det,
  ]
  const [a, c, e] = coef('x')
  const [b, d, f] = coef('y')
  ctx.transform(a, b, c, d, e, f)
  ctx.drawImage(img, 0, 0)
  ctx.restore()
}

// Approximate a perspective warp of img onto quad [tl, tr, br, bl] with vertical slices.
function warpImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, quad: Pt[], slices = 18) {
  const [tl, tr, br, bl] = quad
  const { width: w, height: h } = img
  for (let i = 0; i < slices; i++) {
    const t0 = i / slices
    const t1 = (i + 1) / slices
    const top0 = lerp(tl, tr, t0)
    const top1 = lerp(tl, tr, t1)
    const bot0 = lerp(bl, br, t0)
    const bot1 = lerp(bl, br, t1)
    const x0 = t0 * w
    const x1 = t1 * w
    drawTriangle(ctx, img, top0, top1, bot1, { x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: h })
    drawTriangle(ctx, img, top0, bot1, bot0, { x: x0, y: 0 }, { x: x1, y: h }, { x: x0, y: h })
  }
}

// Pelmet quad hugging the top edge of the window, a little wider and taller than the frame line.
function pelmetQuad([tl, tr, br, bl]: Pt[]): Pt[] {
  const width = Math.hypot(tl.x - tr.x, tl.y - tr.y)
  const height = Math.max(22, width * 0.12)
  const overhang = width * 0.04
  const drop = height * 0.16
  const across = normalize(sub(tr, tl))
  const upLeft = normalize(sub(tl, bl))
  const upRight = normalize(sub(tr, br))
  const left = sub(tl, scale(across, overhang))
  const right = add(tr, scale(across, overhang))
  return [add(left, scale(upLeft, height)), add(right, scale(upRight, height)), add(right, scale(upRight, -drop)), add(left, scale(upLeft, -drop))]
}

export default function MeasureRealtime() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const trackerRef = useRef(createWindowTracker())
  const pelmetRef = useRef<HTMLImageElement | null>(null)
  const lockedRef = useRef(false)
  const cornersRef = useRef<Pt[] | null>(null)
  const foundRef = useRef(false)
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'live'>('idle')
  const [error, setError] = useState('')
  const [found, setFound] = useState(false)
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    lockedRef.current = locked
  }, [locked])

  useEffect(() => {
    loadImage('/pelmet.svg')
      .then((img) => {
        pelmetRef.current = img
      })
      .catch(console.error)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (phase !== 'live' || !video || !canvas) return

    const ctx = canvas.getContext('2d')!
    const sample = document.createElement('canvas')
    const sampleCtx = sample.getContext('2d', { willReadFrequently: true })!
    const tracker = trackerRef.current
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let raf = 0
    let tick = 0
    let running = true

    const resize = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const loop = () => {
      if (!running) return
      raf = requestAnimationFrame(loop)
      if (video.readyState < 2) return
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      ctx.clearRect(0, 0, w, h)
      const vw = video.videoWidth
      const vh = video.videoHeight
      if (!vw || !vh) return
      const rect = coverRect(vw, vh, w, h)

      // detect on every other frame at ≤256px wide
      tick++
      if (!lockedRef.current && tick % 2 === 0) {
        const k = Math.min(1, 256 / vw)
        sample.width = Math.max(48, Math.round(vw * k))
        sample.height = Math.max(48, Math.round(vh * k))
        sampleCtx.drawImage(video, 0, 0, sample.width, sample.height)
        const detection = detectWindow(sampleCtx.getImageData(0, 0, sample.width, sample.height))
        cornersRef.current = tracker.update(
          detection && {
            score: detection.score,
            corners: detection.corners.map((p) => ({ x: (p.x / sample.width) * vw, y: (p.y / sample.height) * vh })),
          },
        )
        const isFound = !!cornersRef.current
        if (foundRef.current !== isFound) {
          foundRef.current = isFound
          setFound(isFound)
        }
      }

      const corners = cornersRef.current
      if (!corners) return
      const pts = corners.map((p) => mapPointToCover(p, vw, vh, rect))

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y))
      ctx.closePath()
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = 1.5
      ctx.setLineDash([6, 6])
      ctx.stroke()
      ctx.restore()

      const pelmet = pelmetRef.current
      if (!pelmet) return
      ctx.save()
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 8
      warpImage(ctx, pelmet, pelmetQuad(pts))
      ctx.restore()
    }

    resize()
    raf = requestAnimationFrame(loop)
    window.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('resize', resize)
    return () => {
      running = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.visualViewport?.removeEventListener('resize', resize)
    }
  }, [phase])

  useEffect(() => {
    const video = videoRef.current
    return () => (video?.srcObject as MediaStream | null)?.getTracks().forEach((track) => track.stop())
  }, [])

  const resetTracking = () => {
    trackerRef.current.reset()
    cornersRef.current = null
    foundRef.current = false
    setLocked(false)
    setFound(false)
  }

  const startCamera = async () => {
    setError('')
    setPhase('requesting')
    try {
      const stream = await openCamera()
      const video = videoRef.current
      if (!video) return stream.getTracks().forEach((track) => track.stop())
      video.srcObject = stream
      video.muted = true
      await video.play()
      resetTracking()
      setPhase('live')
    } catch (err) {
      console.error(err)
      setPhase('idle')
      setError(cameraErrorMessage(err))
    }
  }

  const live = phase === 'live'

  return (
    <div className={`measure${live ? ' measure-live' : ''}`}>
      <video ref={videoRef} className="measure-video" playsInline muted autoPlay />
      <canvas ref={canvasRef} className="measure-canvas" />

      <header className="measure-topbar">
        <a href="/" className="measure-back">
          Back
        </a>
        <img src="/logo-big.png" alt="TOPLY" className={`measure-logo${live ? ' measure-logo-live' : ''}`} />
        <span className="measure-spacer" />
      </header>

      {!live && (
        <div className="measure-gate">
          <p className="chapter-kicker">TOPLY</p>
          <h1>Realtime preview</h1>
          <p>
            Allow camera access, then point at a window. TOPLY detects the opening and places a pelmet along the top in
            real time.
          </p>
          {error && <p className="measure-error">{error}</p>}
          <button type="button" className="chapter-cta" onClick={startCamera} disabled={phase === 'requesting'}>
            {phase === 'requesting' ? 'Opening camera' : 'Enable camera'}
          </button>
          <a href="/measure" className="measure-text-btn">
            Or capture a photo instead
          </a>
        </div>
      )}

      {live && !found && <div className="measure-reticle" aria-hidden="true" />}

      {live && (
        <div className="measure-hud">
          <p className="measure-status">
            {locked ? 'Preview locked' : found ? 'Window found — pelmet preview' : 'Point your camera at a window'}
          </p>
          <div className="measure-actions">
            <button
              type="button"
              className="measure-chip"
              onClick={() => cornersRef.current && setLocked((v) => !v)}
              disabled={!found && !locked}
            >
              {locked ? 'Unlock' : 'Lock preview'}
            </button>
            <button type="button" className="measure-chip" onClick={resetTracking}>
              Rescan
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
