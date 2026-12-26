import { useState, type FormEvent } from 'react'
import { finishImage, type Design, type Finish } from '../lib/catalog'
import { sendInvite } from '../lib/invite'

const HOMES = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Other']

const MESSAGES = {
  idle: '',
  sending: 'Sending your invitation.',
  sent: 'Invitation sent. We will be in touch to arrange a time.',
  'not-connected': 'This form is not connected yet, so nothing was sent.',
  failed: 'Your invitation did not go through. Check your connection and try again.',
}

export default function Invite({ design, finish }: { design: Design; finish: Finish }) {
  const [status, setStatus] = useState<keyof typeof MESSAGES>('idle')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const field = (name: string) => String(new FormData(form).get(name) ?? '').trim()
    setStatus('sending')
    try {
      const result = await sendInvite({
        name: field('name'),
        mobile: field('mobile'),
        locality: field('locality'),
        home: field('home'),
        design: design.name,
        finish: finish.name,
      })
      setStatus(result)
      if (result === 'sent') form.reset()
    } catch (err) {
      console.error(err)
      setStatus('failed')
    }
  }

  return (
    <section id="invite" className="invite" aria-labelledby="invite-title">
      <img className="invite-room" src={finishImage(design, finish)} alt="" loading="lazy" />
      <form onSubmit={submit}>
        <h2 id="invite-title">TOPLY at Home</h2>
        <p>Explore collections, experience materials and find the right TOPLY for your windows.</p>
        <label>
          Your name
          <input name="name" autoComplete="name" required />
        </label>
        <label>
          Mobile number
          <input name="mobile" type="tel" autoComplete="tel" required pattern="[0-9+ ]{10,16}" title="Enter at least 10 digits" />
        </label>
        <label>
          Apartment or locality
          <input name="locality" autoComplete="address-level3" required />
        </label>
        <label>
          Home type
          <select name="home" defaultValue="2 BHK">
            {HOMES.map((home) => (
              <option key={home}>{home}</option>
            ))}
          </select>
        </label>
        <p className="invite-choice">
          Your choice so far is {design.name} in {finish.name}. <a href="#finishes">Change</a>
        </p>
        <button className="btn" disabled={status === 'sending'}>
          Invite TOPLY
        </button>
        <p className="invite-status" role="status">
          {MESSAGES[status]}
        </p>
      </form>
    </section>
  )
}
