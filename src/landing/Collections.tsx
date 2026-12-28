import { DESIGNS, roomImage, type Design } from '../lib/catalog'

export default function Collections({ design, onDesign }: { design: Design; onDesign: (design: Design) => void }) {
  return (
    <section id="collections" className="collections" aria-labelledby="collections-title">
      <h2 id="collections-title">Collections</h2>
      <div className="panels">
        {DESIGNS.map((d) => (
          <article key={d.id} className={`panel${d === design ? ' is-open' : ''}`}>
            <img src={roomImage(d)} alt={`${d.name} pelmet above full-length curtains`} loading="lazy" />
            <button type="button" className="panel-pick" aria-pressed={d === design} onClick={() => onDesign(d)}>
              <span>{d.name}</span>
            </button>
            <div className="panel-more">
              <p>{d.line}</p>
              <a href="#finishes" aria-label={`View finishes for ${d.name}`} onClick={() => onDesign(d)}>
                View finishes
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
