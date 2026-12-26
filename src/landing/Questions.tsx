const QUESTIONS = [
  {
    q: 'Can TOPLY go over my existing curtain rod?',
    a: 'Often, yes. It depends on the window, the rod, its brackets and the space around them. We check this during the home consultation and recommend the right setup.',
  },
  {
    q: 'How long does installation take?',
    a: 'About 15 minutes for a window, depending on its size and the wall around it. Installation is designed to be clean, without the disruption of traditional fitting.',
  },
  {
    q: 'How do I know which size I need?',
    a: 'You don’t need to. Every TOPLY is made to measure, so we take the dimensions, look at how your curtains hang and suggest a size that suits the window.',
  },
  {
    q: 'Is it suitable for every window?',
    a: 'TOPLY works with a range of window and curtain setups. A home consultation is the surest way to confirm yours.',
  },
  {
    q: 'How do I look after it?',
    a: 'Dust it gently with a soft cloth. Avoid harsh chemicals and abrasive cleaners, and follow the care instructions that come with your pelmet.',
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
