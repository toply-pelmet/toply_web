import { useState, type CSSProperties } from 'react'
import { FRAME_COUNT, FRAME_SRC } from '../lib/sequence'

const TABLET = 48 // width, as a percentage of the room picture

export default function LiveLook() {
  const [x, setX] = useState(32)
  return (
    <section id="live-look" className="live-look" aria-labelledby="live-look-title">
      <div className="live-copy">
        <h2 id="live-look-title">Live Look</h2>
        <p>See TOPLY on your own windows during your home consultation.</p>
        <a href="/measure">Try it now with a photo</a>
      </div>
      <div className="live-view">
        <div className="live-room" style={{ '--x': `${x}cqw` } as CSSProperties}>
          <img src={FRAME_SRC(0)} alt="A room with a bare curtain rod" loading="lazy" />
          <div className="tablet">
            <img src={FRAME_SRC(FRAME_COUNT - 1)} alt="The same window on a tablet, with a TOPLY pelmet in place" loading="lazy" />
          </div>
          <input
            type="range"
            min="0"
            max={100 - TABLET}
            step="0.5"
            value={x}
            aria-label="Move the tablet across the room"
            onChange={(e) => setX(Number(e.target.value))}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return
              const room = e.currentTarget.getBoundingClientRect()
              const centre = ((e.clientX - room.left) / room.width) * 100
              setX(Math.min(100 - TABLET, Math.max(0, centre - TABLET / 2)))
            }}
          />
        </div>
      </div>
    </section>
  )
}
