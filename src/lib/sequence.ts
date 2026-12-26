import { asset } from './asset'

export const OPTIONS = ['option-1', 'option-2']
export const DEFAULT_OPTION = 'option-1'
export const FRAME_COUNT = 100

export const FRAME_SRC = (index: number, option = DEFAULT_OPTION) => {
  const dir = OPTIONS.includes(option) ? option : DEFAULT_OPTION
  return asset(`frames/hero/${dir}/${String(index + 1).padStart(4, '0')}.webp`)
}

// What the film shows, in order. `frame` is the 1-based frame at which each caption takes over.
export const CHAPTERS = [
  { frame: 1, title: 'The detail you never knew was missing.', body: 'Modern pelmets for your home.' },
  { frame: 14, title: 'A beautiful view, under a bare rod.', body: 'Rings, brackets and ends, all on show.' },
  { frame: 34, title: 'The brackets come away.', body: 'Two TOPLY end pieces take their place.' },
  { frame: 62, title: 'The front lowers over the rod.', body: 'One piece, made to the width of your window.' },
  { frame: 82, title: 'Now it feels complete.', body: 'Only fabric, light and a clean edge.' },
]

// The frame at which the pelmet is seated on the window.
export const SEATED_FRAME = 80

// The camera moves, so narrow screens follow the window: [frame, window centre as a share of the width].
const WINDOW_PATH = [
  [1, 0.555], [8, 0.572], [15, 0.607], [22, 0.66], [29, 0.7], [64, 0.705], [85, 0.69], [90, 0.627], [95, 0.58], [100, 0.56],
]

export function windowCentre(index: number) {
  const frame = index + 1
  const next = WINDOW_PATH.findIndex(([f]) => f >= frame)
  if (next <= 0) return WINDOW_PATH[0][1]
  const [f0, x0] = WINDOW_PATH[next - 1]
  const [f1, x1] = WINDOW_PATH[next]
  return x0 + ((x1 - x0) * (frame - f0)) / (f1 - f0)
}
