import { asset } from '../lib/asset'
import { finishSurface, type Finish } from '../lib/catalog'

/**
 * The page wears the product. The bar is bare over the film, and once the film's pelmet
 * is seated, a pelmet in the chosen finish lowers over it and lights the page below.
 */
export default function Header({ hung, finish }: { hung: boolean; finish: Finish }) {
  return (
    <header className={`bar${hung ? ' is-hung' : ''}`} data-tone={hung ? finish.tone : 'light'}>
      <div className="bar-pelmet" aria-hidden="true">
        <div className="bar-face" style={{ background: finishSurface(finish) }} />
      </div>
      <a href="#top" className="bar-logo">
        <img src={asset('logo-big.png')} alt="TOPLY, back to top" width="2170" height="725" />
      </a>
      <nav aria-label="Main">
        <a href="#collections">Collections</a>
        <a href="#finishes">Materials &amp; Colours</a>
        <a href="#live-look">Live Look</a>
        <a href="#invite" className="bar-invite">
          Invite TOPLY
        </a>
      </nav>
    </header>
  )
}
