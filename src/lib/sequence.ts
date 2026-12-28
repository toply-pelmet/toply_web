import { asset } from './asset'

/** Full pictures of the room, in the order the light changes. */
export const PLATES = {
  bare: asset('film/bare.webp'),
  fitted: asset('film/fitted.webp'),
  glow: asset('film/glow.webp'),
  lamps: asset('film/lamps.webp'),
  sun: asset('film/sun.webp'),
}

/** The fitting itself only changes this part of the picture, so it is stored as strips over `bare`. */
export const STRIP = { x: 0.26, y: 0.06, w: 0.64, h: 0.24 }
export const STRIP_COUNT = 40
export const stripSrc = (index: number) => asset(`film/strip-${String(index + 1).padStart(2, '0')}.webp`)

// Everything below is timed as a share of the film, from 0 to 1.

/** [time, strip shown]. Brackets leave, end pieces arrive, then the pelmet is fitted. */
export const FITTING = [
  [0.13, -1],
  [0.31, 7],
  [0.35, 7],
  [0.52, 19],
  [0.55, 19],
  [0.76, 39],
] as const

/** The first strip with the pelmet in it. */
export const PELMET_STRIP = 20

/** Each plate fades in over the one before it. */
export const LIGHTING = [
  { plate: 'glow', from: 0.78, to: 0.84 },
  { plate: 'lamps', from: 0.84, to: 0.89 },
  { plate: 'sun', from: 0.88, to: 0.97 },
] as const

/** The pelmet is seated on the window. */
export const SEATED = 0.76

export const CHAPTERS = [
  { from: 0, title: 'The detail you never knew was missing.', body: 'Modern pelmets for your home.' },
  { from: 0.14, title: 'A room, and a bare rod.' },
  { from: 0.35, title: 'The brackets come away.' },
  { from: 0.55, title: 'One piece settles over the rod.' },
  { from: 0.8, title: 'Now it feels like home.' },
]

/** Centre of the window, as a share of the picture's width. */
export const WINDOW_X = 0.58
