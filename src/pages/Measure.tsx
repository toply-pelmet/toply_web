import { useCallback, useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { containRect, detectWindowInImage, type Rect } from '../lib/detect'
import { cameraErrorMessage, loadImage, openCamera, stopStream } from '../lib/media'

const HANDLES = ['nw', 'ne', 'sw', 'se', 'w', 'e'] as const
type DragType = (typeof HANDLES)[number] | 'move'
type Box = { x: number; y: number; width: number; height: number }
type Frame = Rect & { srcW: number; srcH: number }
type Photo = { url: string; width: number; height: number }
type Pelmet = { src: string; aspect: number }
type Drag = { type: DragType; pointerId: number; startX: number; startY: number; start: Box; aspect: number; minW: number }

// Knock out the near-black background of pelmet.png and crop to its bounds.
function trimPelmet(img: HTMLImageElement, threshold = 22): Pelmet {
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h)
  const { data } = pixels
  let minX = w
  let minY = h
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if ((data[i] + data[i + 1] + data[i + 2]) / 3 < threshold || data[i + 3] < 12) {
        data[i + 3] = 0
        continue
      }
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  }
  if (maxX <= minX || maxY <= minY) return { src: img.src, aspect: h / w }

  minX = Math.max(0, minX - 4)
  minY = Math.max(0, minY - 4)
  maxX = Math.min(w - 1, maxX + 4)
  maxY = Math.min(h - 1, maxY + 4)
  const cw = maxX - minX + 1
  const ch = maxY - minY + 1
  ctx.putImageData(pixels, 0, 0)
  const crop = document.createElement('canvas')
  crop.width = cw
  crop.height = ch
  crop.getContext('2d')!.drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch)
  return { src: crop.toDataURL('image/png'), aspect: ch / cw }
}

// Width-driven resize that keeps the pelmet's aspect ratio.
function resizeBox({ type, start, aspect, minW }: Drag, dx: number, dy: number): Box {
  const { x, y, width, height } = start
  if (type === 'move') return { x: x + dx, y: y + dy, width, height }
  const east = type.includes('e')
  const nextW = Math.max(minW, east ? width + dx : width - dx)
  const nextH = nextW * aspect
  const nextX = east ? x : x + width - nextW
  if (type === 'e' || type === 'w') return { x: nextX, y: y + height / 2 - nextH / 2, width: nextW, height: nextH }
  const south = type.includes('s')
  return { x: nextX, y: south ? y : y + height - nextH, width: nextW, height: nextH }
}

export default function Measure() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<Frame | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const photoRef = useRef<Photo | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'camera' | 'review'>('idle')
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [pelmet, setPelmet] = useState<Pelmet | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [found, setFound] = useState(false)
  const [editing, setEditing] = useState(true)

  useEffect(() => {
    loadImage('/pelmet.png').then(trimPelmet).then(setPelmet).catch(console.error)
  }, [])

  useEffect(() => {
    photoRef.current = photo
  }, [photo])

  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      if (!dragRef.current) setEditing(false)
    }, 2000)
  }, [])

  const showEditing = useCallback(() => {
    setEditing(true)
    scheduleHide()
  }, [scheduleHide])

  useEffect(
    () => () => {
      stopStream(videoRef.current)
      clearTimeout(hideTimer.current)
      if (photoRef.current?.url.startsWith('blob:')) URL.revokeObjectURL(photoRef.current.url)
    },
    [],
  )

  const hasBox = !!box
  useEffect(() => {
    if (phase !== 'review' || !hasBox) return
    showEditing()
    return () => clearTimeout(hideTimer.current)
  }, [hasBox, phase, showEditing])

  const fitFrame = useCallback((w: number, h: number): Frame | null => {
    const stage = stageRef.current
    return stage ? { ...containRect(w, h, stage.clientWidth, stage.clientHeight), srcW: w, srcH: h } : null
  }, [])

  const placePelmet = useCallback(
    (img: HTMLImageElement, f: Frame | null) => {
      if (!pelmet || !f) return
      const detected = detectWindowInImage(img)
      if (detected) {
        // sit the pelmet on the detected top edge, slightly wider than the opening
        const [a, b] = detected.corners.map((p) => ({ x: (p.x / f.srcW) * f.dw, y: (p.y / f.srcH) * f.dh }))
        const width = Math.max(80, Math.hypot(a.x - b.x, a.y - b.y) * 1.06)
        const height = width * pelmet.aspect
        setFound(true)
        setBox({ x: (a.x + b.x) / 2 - width / 2, y: (a.y + b.y) / 2 - height * 0.58, width, height })
        return
      }
      const width = f.dw * 0.78
      const height = width * pelmet.aspect
      setFound(false)
      setBox({ x: (f.dw - width) / 2, y: f.dh * 0.16 - height * 0.45, width, height })
    },
    [pelmet],
  )

  const openPhoto = useCallback(
    async (next: Photo) => {
      const prev = photoRef.current
      if (prev?.url.startsWith('blob:') && prev.url !== next.url) URL.revokeObjectURL(prev.url)
      setPhoto(next)
      setPhase('review')
      const img = await loadImage(next.url)
      const f = fitFrame(img.naturalWidth, img.naturalHeight)
      frameRef.current = f
      setFrame(f)
      placePelmet(img, f)
    },
    [fitFrame, placePelmet],
  )

  // The pelmet image may finish processing after the photo was taken.
  useEffect(() => {
    if (phase !== 'review' || !photo || !pelmet || box) return
    let cancelled = false
    loadImage(photo.url).then((img) => {
      if (!cancelled) placePelmet(img, frameRef.current)
    })
    return () => {
      cancelled = true
    }
  }, [phase, photo, pelmet, box, placePelmet])

  useEffect(() => {
    if (phase !== 'review' || !photo) return
    const onResize = () => {
      const prev = frameRef.current
      const next = fitFrame(photo.width, photo.height)
      if (!next) return
      if (prev?.dw) {
        const k = next.dw / prev.dw
        setBox((b) => b && { x: b.x * k, y: b.y * k, width: b.width * k, height: b.height * k })
      }
      frameRef.current = next
      setFrame(next)
    }
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
    }
  }, [fitFrame, phase, photo])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current
      if (drag && e.pointerId === drag.pointerId) setBox(resizeBox(drag, e.clientX - drag.startX, e.clientY - drag.startY))
    }
    const onUp = (e: PointerEvent) => {
      if (dragRef.current?.pointerId !== e.pointerId) return
      dragRef.current = null
      scheduleHide()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [scheduleHide])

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
      setPhase('camera')
    } catch (err) {
      console.error(err)
      setPhase('idle')
      setError(cameraErrorMessage(err))
    }
  }

  const capture = async () => {
    const video = videoRef.current
    if (!video || video.readyState < 2) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    stopStream(video)
    await openPhoto({ url: canvas.toDataURL('image/jpeg', 0.92), width: canvas.width, height: canvas.height })
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    const url = URL.createObjectURL(file)
    const img = await loadImage(url)
    stopStream(videoRef.current)
    await openPhoto({ url, width: img.naturalWidth, height: img.naturalHeight })
  }

  const startDrag = (e: ReactPointerEvent<HTMLElement>, type: DragType) => {
    if (!box || !pelmet) return
    e.preventDefault()
    e.stopPropagation()
    setEditing(true)
    clearTimeout(hideTimer.current)
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = {
      type,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      start: { ...box },
      aspect: pelmet.aspect,
      minW: 72,
    }
  }

  const retake = () => {
    if (photo?.url.startsWith('blob:')) URL.revokeObjectURL(photo.url)
    setPhoto(null)
    setBox(null)
    setFrame(null)
    setFound(false)
    frameRef.current = null
    startCamera()
  }

  const live = phase === 'camera' || phase === 'review'

  return (
    <div className={`measure${live ? ' measure-live' : ''}`}>
      <div ref={stageRef} className="measure-stage">
        <video
          ref={videoRef}
          className={`measure-video${phase === 'camera' ? '' : ' measure-video-off'}`}
          playsInline
          muted
          autoPlay
        />
        {phase === 'review' && photo && frame && (
          <div className="measure-photo-frame" style={{ left: frame.dx, top: frame.dy, width: frame.dw, height: frame.dh }}>
            <img src={photo.url} alt="Captured window" className="measure-photo" />
            {box && pelmet && (
              <div
                className={`measure-pelmet${editing ? ' is-editing' : ''}`}
                style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                onPointerDown={(e) => startDrag(e, 'move')}
              >
                <img src={pelmet.src} alt="TOPLY pelmet" draggable={false} />
                {HANDLES.map((handle) => (
                  <span
                    key={handle}
                    className={`measure-handle measure-handle-${handle}`}
                    onPointerDown={(e) => startDrag(e, handle)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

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
          <h1>Measure your window</h1>
          <p>
            Capture a photo of your window. TOPLY finds the top of the opening and places a pelmet you can drag and resize.
          </p>
          {error && <p className="measure-error">{error}</p>}
          <button type="button" className="chapter-cta" onClick={startCamera} disabled={phase === 'requesting'}>
            {phase === 'requesting' ? 'Opening camera' : 'Enable camera'}
          </button>
          <button type="button" className="measure-text-btn" onClick={() => fileRef.current?.click()}>
            Upload a photo
          </button>
          <a href="/measure-realtime" className="measure-text-btn">
            Or try the realtime preview
          </a>
        </div>
      )}

      {phase === 'camera' && (
        <>
          <div className="measure-reticle" aria-hidden="true" />
          <div className="measure-hud">
            <p className="measure-status">Line up the full window, then capture</p>
            <div className="measure-actions">
              <button type="button" className="measure-shutter" onClick={capture}>
                Capture
              </button>
              <button type="button" className="measure-chip" onClick={() => fileRef.current?.click()}>
                Upload
              </button>
            </div>
          </div>
        </>
      )}

      {phase === 'review' && (
        <div className="measure-hud">
          <p className="measure-status">
            {found ? 'Window found — drag or resize the pelmet' : 'Place the pelmet on the window top, then drag or resize'}
          </p>
          <div className="measure-actions">
            <button type="button" className="measure-chip" onClick={retake}>
              Retake
            </button>
          </div>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
    </div>
  )
}
