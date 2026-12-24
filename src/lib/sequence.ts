export const OPTIONS = ['option-1', 'option-2']
export const DEFAULT_OPTION = 'option-1'
export const FRAME_COUNT = 100

export const FRAME_SRC = (index: number, option = DEFAULT_OPTION) => {
  const dir = OPTIONS.includes(option) ? option : DEFAULT_OPTION
  return `/frames/hero/${dir}/${String(index + 1).padStart(4, '0')}.webp`
}

// `frame` is the 1-based frame at which each chapter fades in.
export const CHAPTERS = [
  {
    index: '01',
    kicker: 'The view',
    title: 'The Detail \nYou Never Knew\n Was Missing',
    body: 'A new perspective on the modern window.',
    frame: 1,
  },
  { index: '02', kicker: 'Almost Complete', title: 'Almost Complete', body: '', frame: 15 },
  { index: '03', kicker: '', title: 'Watch It Disappear', body: '', frame: 32 },
  { index: '04', kicker: '', title: 'Now It Feels Complete.', body: '', frame: 80 },
]
