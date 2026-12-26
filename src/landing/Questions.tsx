const QUESTIONS = [
  {
    q: 'Will it fit my window?',
    a: 'TOPLY suits a range of windows and curtain setups, and is made to measure. We confirm yours at home.',
  },
  {
    q: 'Can I keep my curtain rod?',
    a: 'Often, yes. It depends on the rod, its brackets and the space around them.',
  },
  {
    q: 'How long does it take to install?',
    a: 'About 15 minutes a window, depending on its size and the wall.',
  },
]

export default function Questions() {
  return (
    <section id="questions" className="questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Good to know</h2>
      <div>
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} name="questions">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
