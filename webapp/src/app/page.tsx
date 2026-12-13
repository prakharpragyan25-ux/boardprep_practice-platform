import Link from "next/link";
import "@/styles/landing.css";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import Logo from "@/components/Logo";
import LandingFx from "@/components/landing/LandingFx";
import TeamMap from "@/components/landing/TeamMap";

const SCHOOL = "Chinmaya Vidyalaya, Bokaro Steel City";

const studentTools = [
  { name: "Question of the day", note: "One question from your teacher, every school day" },
  { name: "Previous-year papers", note: "Original CBSE PDFs" },
  { name: "Mock tests", note: "Full timed papers" },
  { name: "Revision", note: "Cheat sheets and short videos" },
  { name: "My results", note: "Every test you took" },
  { name: "Doubts", note: "Write what you could not understand" },
  { name: "Digital books", note: "Read your books on screen" },
];
const teacherTools = [
  { name: "Question of the day", note: "Set it for a class" },
  { name: "Mock tests", note: "Publish timed papers" },
  { name: "Doubts", note: "Answer what students ask" },
  { name: "Announcements", note: "Post school updates and notices" },
  { name: "Reports", note: "See how each class is doing" },
];
const strip = ["Previous-year papers", "Mock tests", "Revision", "Doubts", "My results", "Digital books", "Question of the day", "Announcements"];
export default function HomePage() {
  const stripItems = [...strip, ...strip];
  return (
    <main className="land">
      <LandingFx />

      {/* brown band: the ribbon, with Login at the top, and the hero panel */}
      <div className="land-band brown">
        <div className="land-wrap">
          <header className="land-top">
            <Link href="/" className="land-tab" aria-label="BoardPrep home">
              <Logo />
              <b>BoardPrep</b>
            </Link>
            <nav className="land-nav" aria-label="Main">
              <a href="#home" className="is-now" aria-current="page">Home</a>
              <a href="#what-you-get">What you get</a>
              <a href="#pitch">Our pitch</a>
              <a href="#school">Our school</a>
              <a href="#team">Team</a>
              <Link href="/login" className="land-login-pill keep">Login</Link>
            </nav>
          </header>

          <section id="home" className="land-panel land-hero" aria-label="BoardPrep">
            <span className="land-orb o1" data-float aria-hidden="true" />
            <span className="land-orb o2" data-float aria-hidden="true" />
            <div>
              <SplitText
                tag="h1"
                text="Practise the board paper before the board paper."
                splitType="words"
                effect="rise"
                trigger="load"
                textAlign="left"
                mask={false}
                delay={60}
              />
              <AnimatedContent distance={30} delay={0.5} duration={0.8}>
                <p className="land-lead">
                  BoardPrep is a practice platform for Class 10 and Class 12 CBSE board exams. Work through original
                  previous-year papers, sit full timed mock tests and revise from short cheat sheets and videos.
                </p>
                <p className="land-lead">Stuck on something? Write your doubt and your teacher answers it.</p>
                <div className="land-cta">
                  <a className="land-btn" href="#what-you-get">See what you get</a>
                  <a className="land-btn ghost" href="#pitch">Read our pitch</a>
                </div>
              </AnimatedContent>
            </div>
            <figure>
              <AnimatedContent distance={60} direction="horizontal" reverse delay={0.3} duration={1} scale={0.92}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img data-float src="/mascot-study-clean.webp" alt="A student in an orange hoodie studying on a laptop, surrounded by books" width={640} height={542} />
              </AnimatedContent>
            </figure>
          </section>
        </div>
      </div>

      {/* a sliding strip of what is inside */}
      <div className="land-marquee" aria-hidden="true">
        <div className="land-marquee-track">
          {stripItems.map((s, i) => (
            <span key={i}>{s}<i /></span>
          ))}
        </div>
      </div>

      {/* white band: what you get */}
      <div id="what-you-get" className="land-band white">
        <span className="land-block b1" data-parallax="120" aria-hidden="true" />
        <div className="land-wrap land-sec" role="region" aria-labelledby="get-h">
          <div className="land-with-pic">
            <AnimatedContent distance={50}>
              <h2 id="get-h">Everything a board student practises with</h2>
              <p className="land-intro">One place for papers, tests, revision and questions, with teachers close by.</p>
            </AnimatedContent>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-float src="/mascot-idea-head-clean.webp" alt="" width={263} height={244} />
          </div>
          <div className="land-two">
            <div>
              <h3>For students</h3>
              <AnimatedContent distance={40} stagger={0.08} duration={0.7}>
                <ul className="land-list big">
                  {studentTools.map((t) => (
                    <li key={t.name}><b>{t.name}</b><span>{t.note}</span></li>
                  ))}
                </ul>
              </AnimatedContent>
            </div>
            <div>
              <h3>For teachers</h3>
              <AnimatedContent distance={40} stagger={0.08} duration={0.7} delay={0.15}>
                <ul className="land-list">
                  {teacherTools.map((t) => (
                    <li key={t.name}><b>{t.name}</b><span>{t.note}</span></li>
                  ))}
                </ul>
              </AnimatedContent>
            </div>
          </div>
        </div>
      </div>

      {/* brown band: the school */}
      <div id="school" className="land-band brown">
        <div className="land-wrap land-sec" role="region" aria-labelledby="school-h">
          <AnimatedContent distance={60} scale={0.97} duration={0.9}>
            <div className="land-panel land-school">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-float src="/mascot-idea-clean.webp" alt="" width={263} height={520} />
              <div>
                <span className="land-chip">Now in use</span>
                <h2 id="school-h">{SCHOOL}</h2>
                <p className="land-lead">
                  BoardPrep is running at {SCHOOL} for its Class 10 and Class 12 students and teachers. Everyone signs in
                  with their school email and school registration number.
                </p>
              </div>
            </div>
          </AnimatedContent>
        </div>
      </div>

      {/* white band: the pitch, told like a tea stall on the street */}
      <div id="pitch" className="land-band white">
        <span className="land-block b2" data-parallax="140" aria-hidden="true" />
        <div className="land-wrap land-sec" role="region" aria-labelledby="pitch-h">
          <AnimatedContent distance={50}>
            <h2 id="pitch-h">Our pitch: the tea stall of board-exam practice</h2>
            <p className="land-intro">
              The best tea stall is simple, always open and within everyone&rsquo;s reach. That is the standard we hold
              BoardPrep to.
            </p>
          </AnimatedContent>
          <AnimatedContent distance={50} stagger={0.12} duration={0.8} staggerFrom="start">
            <ol className="land-pitch">
              <li>
                <h3>The problem</h3>
                <p>
                  Past papers, mock tests and answers to doubts sit in different places, and one teacher cannot answer
                  forty students at once.
                </p>
              </li>
              <li>
                <h3>Our answer</h3>
                <p>
                  One simple place: real CBSE papers, timed mock tests, revision and a doubts desk, with the teacher
                  one tap away.
                </p>
              </li>
              <li>
                <h3>The proof</h3>
                <p>It is already running at {SCHOOL}, with Class 10 and Class 12 students and their teachers.</p>
              </li>
              <li>
                <h3>Why it will last</h3>
                <p>No clutter and no fuss. Students open it, practise, and get on with their day, like a quick cup of chai.</p>
              </li>
            </ol>
          </AnimatedContent>
        </div>
      </div>

      {/* brown band: people and footer */}
      <div id="team" className="land-band brown">
        <div className="land-wrap land-sec" role="region" aria-labelledby="team-h">
          <AnimatedContent distance={50}>
            <h2 id="team-h">The people behind BoardPrep</h2>
            <p className="land-intro">Made for the students and teachers of our school.</p>
          </AnimatedContent>
          <AnimatedContent distance={50} scale={0.98}>
            <TeamMap />
          </AnimatedContent>
          <footer className="land-foot">
            <span>BoardPrep, for Class 10 and Class 12</span>
            <span>
              Already have an account? <Link href="/login">Login</Link>
            </span>
            <span>
              <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link>
            </span>
          </footer>
        </div>
      </div>
    </main>
  );
}
