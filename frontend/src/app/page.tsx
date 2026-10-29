import Link from "next/link";

const steps = [
  { title: "Sign in with your email", text: "We send a 6-digit code. No password to remember." },
  { title: "Pick a subject", text: "Browse questions by chapter, or jump into a mock test." },
  { title: "Take a timed test", text: "Answer, mark for review, and submit before the clock runs out." },
  { title: "See what to revise", text: "Your results show which topics need more practice." },
];

export default function IntroPage() {
  return (
    <>
      <header className="site-nav">
        <div className="logo" style={{ margin: 0 }}>
          Board<b>Prep</b>
        </div>
        <Link href="/login" className="btn btn-ghost">
          Sign in
        </Link>
      </header>

      <main className="wrap">
        <section className="hero" aria-labelledby="hero-title">
          <div>
            <p className="eyebrow">Board exam practice, Class 10 and 12</p>
            <h1 id="hero-title">
              Practise the <span className="underline-sand">board paper</span> before the board paper.
            </h1>
            <p style={{ maxWidth: 440, marginBottom: "1.25rem" }}>
              Previous-year questions, timed mock tests and a clear list of what to revise next.
            </p>
            <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
              <Link href="/login" className="btn btn-primary">
                Start practising
              </Link>
              <a href="#how" className="btn btn-ghost">
                How it works
              </a>
            </div>
          </div>

          <div className="card" aria-label="Example of a test question">
            <div className="row-between">
              <span className="tag">Sample question</span>
              <span style={{ color: "var(--blue-text)", fontWeight: 700 }}>12:40</span>
            </div>
            <p className="muted" style={{ margin: "0.6rem 0 0.2rem" }}>
              Maths mock test, Question 1 of 6
            </p>
            <p style={{ color: "var(--ink)", fontSize: "1.05rem" }}>If 2x + 6 = 14, what is x?</p>
            {["3", "4", "5", "8"].map((o, i) => (
              <div key={o} className="option" style={i === 1 ? { borderColor: "var(--emerald)" } : undefined}>
                <span>{String.fromCharCode(65 + i)}.</span>
                <span>{o}</span>
                {i === 1 && <span style={{ marginLeft: "auto", color: "var(--emerald)" }}>Selected</span>}
              </div>
            ))}
          </div>
        </section>

        <section id="how" aria-labelledby="how-title" style={{ paddingBottom: "3rem" }}>
          <h2 id="how-title">How it works</h2>
          <ol className="steps" style={{ listStyle: "none", padding: 0, margin: "1rem 0 0" }}>
            {steps.map((s, i) => (
              <li key={s.title}>
                <div className="step-n">{i + 1}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="site-foot">
        <span>BoardPrep. Board exam practice for Class 10 and 12.</span>
        <span style={{ display: "flex", gap: "1rem" }}>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </span>
      </footer>
    </>
  );
}
