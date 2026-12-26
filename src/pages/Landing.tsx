import { useState } from 'react'
import '../landing.css'
import BeforeAfter from '../landing/BeforeAfter'
import Collections from '../landing/Collections'
import Film from '../landing/Film'
import Finishes from '../landing/Finishes'
import Header from '../landing/Header'
import Invite from '../landing/Invite'
import LiveLook from '../landing/LiveLook'
import Questions from '../landing/Questions'
import { asset } from '../lib/asset'
import { DESIGNS, FINISHES, type Design, type Finish } from '../lib/catalog'
import { DEFAULT_OPTION } from '../lib/sequence'

export default function Landing({ option = DEFAULT_OPTION }: { option?: string }) {
  const [seated, setSeated] = useState(false)
  const [design, setDesign] = useState<Design>(DESIGNS[0])
  const [finish, setFinish] = useState<Finish>(FINISHES[0])

  return (
    <div id="top" className="landing">
      <Header hung={seated} finish={finish} />
      <main>
        <Film option={option} onSeated={setSeated} />
        <section className="detail" aria-labelledby="detail-title">
          <img src={asset('renders/detail-aurora-walnut.webp')} alt="The curved end of a walnut TOPLY pelmet above a linen curtain" />
          <div>
            <h2 id="detail-title">Only fabric and light.</h2>
            <p>Made to measure. Professionally installed.</p>
          </div>
        </section>
        <Collections design={design} onDesign={setDesign} />
        <BeforeAfter />
        <Finishes design={design} finish={finish} onDesign={setDesign} onFinish={setFinish} />
        <LiveLook />
        <Questions />
        <Invite design={design} finish={finish} />
      </main>
      <footer className="foot">
        <img src={asset('logo-big.png')} alt="TOPLY" width="2170" height="725" />
        <p>The final touch.</p>
        <p>© 2026 A brand by Form &amp; Finish Private Limited. Product images are illustrative.</p>
      </footer>
    </div>
  )
}
