import { asset } from './asset'

// `shape` is the outline of the front, drawn in a 64 by 20 box.
export const DESIGNS = [
  { id: 'linear', name: 'Linear', line: 'Straight, square, quiet.', shape: 'M2 4h60v12H2z' },
  { id: 'aurora', name: 'Aurora', line: 'Soft, curving ends.', shape: 'M8 4h48a6 6 0 0 1 0 12H8A6 6 0 0 1 8 4z' },
  { id: 'float', name: 'Float', line: 'A lower edge that lifts in an arch.', shape: 'M2 2h60v16h-5Q32 1 7 18H2z' },
  { id: 'shadow', name: 'Shadow', line: 'Three tiers, each casting its own shadow.', shape: 'M2 2h60v4.5H2zM5 7.75h54v4.5H5zM8 13.5h48V18H8z' },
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

export const roomImage = (design: Design) => asset(`renders/room-${design.id}.webp`)
export const finishImage = (design: Design, finish: Finish) => asset(`renders/finish-${design.id}-${finish.id}.webp`)
/** CSS background for a flat piece of the finish. */
export const finishSurface = (finish: Finish) =>
  finish.grain ? `${finish.color} url("${asset(`renders/grain-${finish.id}.webp`)}") center / cover` : finish.color
