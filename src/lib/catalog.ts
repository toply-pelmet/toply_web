import { asset } from './asset'

export const DESIGNS = [
  { id: 'linear', name: 'Linear', line: 'A straight, square front with one clean edge.', room: 'white' },
  { id: 'aurora', name: 'Aurora', line: 'The ends curve back to the wall, with no hard corner.', room: 'white' },
  { id: 'float', name: 'Float', line: 'The front stands off a darker frame, so it seems to hover.', room: 'white' },
  { id: 'shadow', name: 'Shadow', line: 'A dark body above a slim, light lower edge.', room: 'black' },
] as const

// `tone` is the colour of text and logo that stays legible on the finish.
export const FINISHES = [
  { id: 'white', name: 'Matte White', color: '#e6e2d9', tone: 'dark', grain: false },
  { id: 'teak', name: 'Teak', color: '#8d5c33', tone: 'light', grain: true },
  { id: 'walnut', name: 'Walnut', color: '#452c1e', tone: 'light', grain: true },
  { id: 'black', name: 'Matte Black', color: '#262624', tone: 'light', grain: false },
  { id: 'oak', name: 'Light Oak', color: '#c4a071', tone: 'dark', grain: true },
] as const

export type Design = (typeof DESIGNS)[number]
export type Finish = (typeof FINISHES)[number]

export const roomImage = (design: Design) => asset(`renders/room-${design.id}-${design.room}.webp`)
export const finishImage = (design: Design, finish: Finish) => asset(`renders/finish-${design.id}-${finish.id}.webp`)
/** CSS background for a flat piece of the finish. */
export const finishSurface = (finish: Finish) =>
  finish.grain ? `${finish.color} url("${asset(`renders/grain-${finish.id}.webp`)}") center / cover` : finish.color
