// Heuristic window detector: finds the largest bright (or dark) rectangular blob
// in a downscaled grayscale image and returns its four corners.

export type Pt = { x: number; y: number }
export type Detection = { score: number; corners: Pt[] } // [topLeft, topRight, bottomRight, bottomLeft]
export type Rect = { dx: number; dy: number; dw: number; dh: number }

type Blob = {
  count: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  corners: Pt[]
}

function dilate(mask: Uint8Array, w: number, h: number) {
  const out = new Uint8Array(mask.length)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (mask[i] || mask[i - 1] || mask[i + 1] || mask[i - w] || mask[i + w]) out[i] = 1
    }
  }
  return out
}

function findBlobs(mask: Uint8Array, w: number, h: number, minCount: number) {
  const seen = new Uint8Array(mask.length)
  const qx = new Int16Array(mask.length)
  const qy = new Int16Array(mask.length)
  const blobs: Blob[] = []

  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue
    let head = 0
    let tail = 1
    const sx = start % w
    const sy = (start / w) | 0
    qx[0] = sx
    qy[0] = sy
    seen[start] = 1

    let count = 0
    let minX = sx
    let maxX = sx
    let minY = sy
    let maxY = sy
    // extreme points along the diagonals approximate the corners
    let tl = { x: sx, y: sy, s: sx + sy }
    let tr = { x: sx, y: sy, s: -sx + sy }
    let br = { x: sx, y: sy, s: -sx - sy }
    let bl = { x: sx, y: sy, s: sx - sy }

    const visit = (x: number, y: number) => {
      const i = y * w + x
      if (!seen[i] && mask[i]) {
        seen[i] = 1
        qx[tail] = x
        qy[tail] = y
        tail++
      }
    }

    while (head < tail) {
      const x = qx[head]
      const y = qy[head]
      head++
      count++
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      if (x + y < tl.s) tl = { x, y, s: x + y }
      if (-x + y < tr.s) tr = { x, y, s: -x + y }
      if (-x - y < br.s) br = { x, y, s: -x - y }
      if (x - y < bl.s) bl = { x, y, s: x - y }
      if (x + 1 < w) visit(x + 1, y)
      if (x - 1 >= 0) visit(x - 1, y)
      if (y + 1 < h) visit(x, y + 1)
      if (y - 1 >= 0) visit(x, y - 1)
    }

    if (count >= minCount) {
      blobs.push({
        count,
        minX,
        maxX,
        minY,
        maxY,
        corners: [tl, tr, br, bl].map(({ x, y }) => ({ x, y })),
      })
    }
  }
  return blobs
}

function edgeStrength(gray: Uint8Array, w: number, h: number, b: Blob) {
  let total = 0
  let samples = 0
  const sample = (px: number, py: number) => {
    const x = Math.max(1, Math.min(w - 2, px))
    const y = Math.max(1, Math.min(h - 2, py))
    const gx = gray[y * w + x + 1] - gray[y * w + x - 1]
    const gy = gray[(y + 1) * w + x] - gray[(y - 1) * w + x]
    total += Math.abs(gx) + Math.abs(gy)
    samples++
  }
  for (let x = b.minX; x <= b.maxX; x += 2) {
    sample(x, b.minY)
    sample(x, b.maxY)
  }
  for (let y = b.minY; y <= b.maxY; y += 2) {
    sample(b.minX, y)
    sample(b.maxX, y)
  }
  return samples ? total / samples / 255 : 0
}

function scoreBlob(b: Blob, gray: Uint8Array, w: number, h: number): Detection | null {
  const bw = b.maxX - b.minX + 1
  const bh = b.maxY - b.minY + 1
  if (bw < 18 || bh < 18) return null
  const area = b.count / (w * h)
  if (area < 0.045 || area > 0.58) return null
  const fill = b.count / (bw * bh)
  if (fill < 0.4) return null
  const aspect = bw / bh
  if (aspect < 0.28 || aspect > 3.8) return null

  const touching =
    Number(b.minX <= 1) + Number(b.maxX >= w - 2) + Number(b.minY <= 1) + Number(b.maxY >= h - 2)
  if (touching >= 3) return null

  const sorted = [...b.corners].sort((p, q) => p.y - q.y || p.x - q.x)
  const top = sorted.slice(0, 2).sort((p, q) => p.x - q.x)
  const bottom = sorted.slice(2).sort((p, q) => p.x - q.x)
  if (top.length < 2 || bottom.length < 2) return null

  const cx = (b.minX + b.maxX) / 2 / w
  const cy = (b.minY + b.maxY) / 2 / h
  const centered = 1 - Math.min(1, Math.hypot(cx - 0.5, cy - 0.48) / 0.72)

  return {
    score:
      0.28 * fill +
      0.22 * Math.min(area / 0.28, 1) +
      0.24 * Math.min(1, 2.2 * edgeStrength(gray, w, h, b)) +
      0.12 * (aspect >= 0.45 && aspect <= 2.4 ? 1 : 0.62) +
      0.14 * centered,
    corners: [top[0], top[1], bottom[1], bottom[0]],
  }
}

function bestBlob(mask: Uint8Array, gray: Uint8Array, w: number, h: number) {
  let best: Detection | null = null
  for (const blob of findBlobs(mask, w, h, Math.round(w * h * 0.045))) {
    const candidate = scoreBlob(blob, gray, w, h)
    if (candidate && (!best || candidate.score > best.score)) best = candidate
  }
  return best
}

function boxBlur3(src: Uint8Array, w: number, h: number) {
  const tmp = new Uint8Array(src.length)
  const out = new Uint8Array(src.length)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0
      let n = 0
      for (let k = -1; k <= 1; k++) {
        const xx = x + k
        if (xx >= 0 && xx < w) {
          sum += src[y * w + xx]
          n++
        }
      }
      tmp[y * w + x] = (sum / n) | 0
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0
      let n = 0
      for (let k = -1; k <= 1; k++) {
        const yy = y + k
        if (yy >= 0 && yy < h) {
          sum += tmp[yy * w + x]
          n++
        }
      }
      out[y * w + x] = (sum / n) | 0
    }
  }
  return out
}

export function detectWindow(image: ImageData): Detection | null {
  const { width: w, height: h, data } = image
  const luma = new Uint8Array(w * h)
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    luma[p] = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8
  }
  const gray = boxBlur3(luma, w, h)

  let sum = 0
  for (const v of gray) sum += v
  const mean = sum / gray.length
  let variance = 0
  for (const v of gray) variance += (v - mean) ** 2
  const offset = Math.max(18, 0.85 * Math.sqrt(variance / gray.length))

  const bright = new Uint8Array(gray.length)
  const dark = new Uint8Array(gray.length)
  const hi = Math.min(210, mean + offset)
  const lo = Math.max(28, mean - offset)
  for (let i = 0; i < gray.length; i++) {
    if (gray[i] >= hi) bright[i] = 1
    if (gray[i] <= lo) dark[i] = 1
  }

  const b = bestBlob(dilate(bright, w, h), gray, w, h)
  const d = bestBlob(dilate(dark, w, h), gray, w, h)
  const best = !d || (b && b.score >= d.score) ? b : d
  if (!best || best.score < 0.42) return null
  return { score: best.score, corners: best.corners.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })) }
}

export function detectWindowInImage(img: HTMLImageElement, maxWidth = 480): Detection | null {
  const nw = img.naturalWidth || img.width
  const nh = img.naturalHeight || img.height
  const scale = Math.min(1, maxWidth / nw)
  const cw = Math.max(48, Math.round(nw * scale))
  const ch = Math.max(48, Math.round(nh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, cw, ch)
  const result = detectWindow(ctx.getImageData(0, 0, cw, ch))
  return result && {
    score: result.score,
    corners: result.corners.map((p) => ({ x: (p.x / cw) * nw, y: (p.y / ch) * nh })),
  }
}

export function containRect(sw: number, sh: number, cw: number, ch: number): Rect {
  const ratio = sw / sh
  if (ratio > cw / ch) {
    const dh = cw / ratio
    return { dx: 0, dy: (ch - dh) / 2, dw: cw, dh }
  }
  const dw = ch * ratio
  return { dx: (cw - dw) / 2, dy: 0, dw, dh: ch }
}

export function coverRect(sw: number, sh: number, cw: number, ch: number): Rect {
  const ratio = sw / sh
  if (ratio > cw / ch) {
    const dw = ch * ratio
    return { dx: (cw - dw) / 2, dy: 0, dw, dh: ch }
  }
  const dh = cw / ratio
  return { dx: 0, dy: (ch - dh) / 2, dw: cw, dh }
}

export function mapPointToCover(p: Pt, sw: number, sh: number, rect: Rect): Pt {
  return { x: rect.dx + (p.x / sw) * rect.dw, y: rect.dy + (p.y / sh) * rect.dh }
}

// Smooths detections across video frames and drops the lock after ~14 misses.
export function createWindowTracker() {
  let corners: Pt[] | null = null
  let misses = 0
  return {
    reset() {
      corners = null
      misses = 0
    },
    update(detection: Detection | null) {
      if (!detection) {
        if (++misses > 14) corners = null
        return corners
      }
      misses = 0
      if (!corners) return (corners = detection.corners.map((p) => ({ ...p })))
      const k = detection.score > 0.62 ? 0.32 : 0.18
      corners = corners.map((p, i) => ({
        x: p.x + (detection.corners[i].x - p.x) * k,
        y: p.y + (detection.corners[i].y - p.y) * k,
      }))
      return corners
    },
  }
}
