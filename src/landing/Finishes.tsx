import { useState } from 'react'
import { DESIGNS, FINISHES, finishImage, finishSurface, type Design, type Finish } from '../lib/catalog'

type Props = {
  design: Design
  finish: Finish
  onDesign: (design: Design) => void
  onFinish: (finish: Finish) => void
}

export default function Finishes({ design, finish, onDesign, onFinish }: Props) {
  const src = finishImage(design, finish)
  // The last picture stays underneath until the new one has loaded and faded in.
  const [shown, setShown] = useState(src)
  const label = `${design.name} in ${finish.name}`

  return (
    <section id="finishes" className="finishes" aria-labelledby="finishes-title">
      <div className="finish-stage">
        <img src={shown} alt="" loading="lazy" />
        {src !== shown && (
          <img
            key={src}
            src={src}
            alt=""
            className="is-arriving"
            onAnimationEnd={() => setShown(src)}
            onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
          />
        )}
        <span className="sr-only" role="img" aria-label={`Close view of ${label}`} />
      </div>
      <div className="finish-body">
        <div className="finish-title">
          <h2 id="finishes-title">Materials &amp; Colours</h2>
          <p>Find a finish that suits your home.</p>
        </div>
        <div className="finish-controls">
          <fieldset className="swatches">
            <legend className="sr-only">Finish</legend>
            {FINISHES.map((f) => (
              <label key={f.id}>
                <input type="radio" name="finish" className="sr-only" checked={f === finish} onChange={() => onFinish(f)} />
                <span className="swatch" style={{ background: finishSurface(f) }} />
                {f.name}
              </label>
            ))}
          </fieldset>
          <fieldset className="designs">
            <legend className="sr-only">Collection</legend>
            {DESIGNS.map((d) => (
              <label key={d.id}>
                <input type="radio" name="design" className="sr-only" checked={d === design} onChange={() => onDesign(d)} />
                <span>
                  <svg viewBox="0 0 64 20" aria-hidden="true">
                    <path d={d.shape} />
                  </svg>
                  {d.name}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="finish-choice" aria-live="polite">
            {label}
          </p>
        </div>
      </div>
    </section>
  )
}
