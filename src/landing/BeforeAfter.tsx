import { useState } from 'react'
import { asset } from '../lib/asset'

export default function BeforeAfter() {
  const [pos, setPos] = useState(50)
  return (
    <section id="before-after" className="before-after" aria-labelledby="before-after-title">
      <h2 id="before-after-title">Before &amp; After</h2>
      <div className="compare">
        <img src={asset('renders/ba-after.webp')} alt="The same room, warm and sunlit, with a curved walnut TOPLY pelmet" loading="lazy" />
        <img
          src={asset('renders/ba-before.webp')}
          alt="A grey, flat room with a bare curtain rod"
          loading="lazy"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <span className="compare-line" style={{ left: `${pos}%` }} aria-hidden="true" />
        <span className="compare-tag" style={{ opacity: pos > 14 ? 1 : 0 }}>
          Before
        </span>
        <span className="compare-tag" style={{ opacity: pos < 82 ? 1 : 0 }}>
          With TOPLY
        </span>
        <input
          type="range"
          min="0"
          max="100"
          step="0.5"
          value={pos}
          aria-label="Slide between before and with TOPLY"
          onChange={(e) => setPos(Number(e.target.value))}
        />
      </div>
    </section>
  )
}
