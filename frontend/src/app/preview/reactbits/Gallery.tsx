"use client";

import { useState } from "react";
import "./preview.css";
import SplitText from "@/components/reactbits/SplitText/SplitText";
import CountUp from "@/components/reactbits/CountUp/CountUp";
import ShinyText from "@/components/reactbits/ShinyText/ShinyText";
import BlurText from "@/components/reactbits/BlurText/BlurText";
import GradientText from "@/components/reactbits/GradientText/GradientText";
import TextType from "@/components/reactbits/TextType/TextType";
import AnimatedContent from "@/components/reactbits/AnimatedContent/AnimatedContent";
import FadeContent from "@/components/reactbits/FadeContent/FadeContent";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder";
import GlareHover from "@/components/reactbits/GlareHover/GlareHover";
import ClickSpark from "@/components/reactbits/ClickSpark/ClickSpark";
import ElectricBorder from "@/components/reactbits/ElectricBorder/ElectricBorder";
import SquishSwitch from "@/components/reactbits/SquishSwitch/SquishSwitch";
import RubberSegment from "@/components/reactbits/RubberSegment/RubberSegment";
import WarmTooltip, { WarmTooltipGroup } from "@/components/reactbits/WarmTooltip/WarmTooltip";
import LatticeLoader from "@/components/reactbits/LatticeLoader/LatticeLoader";
import Counter from "@/components/reactbits/Counter/Counter";

/* Canvas and prop based components cannot read CSS variables, so the BoardPrep palette is repeated here. */
const C = { navyDeep: "#000000", navy: "#140605", blue: "#640300", cream: "#F6E7D6", yellow: "#EA5A15", orange: "#E83A2A" };

function Demo({ n, title, note, replay, children }: { n: number; title: string; note: string; replay?: boolean; children: (key: number) => React.ReactNode }) {
  const [key, setKey] = useState(0);
  return (
    <section className="card rb-card">
      <div className="rb-head">
        <span className="rb-num">{String(n).padStart(2, "0")}</span>
        {replay && (
          <button type="button" className="rb-replay" onClick={() => setKey((k) => k + 1)}>
            Replay
          </button>
        )}
      </div>
      <h2 className="rb-title">{title}</h2>
      <p className="rb-note">{note}</p>
      <div className="rb-stage">{children(key)}</div>
    </section>
  );
}

export default function ReactBitsPreview() {
  const [on, setOn] = useState(false);
  const [num, setNum] = useState(1280);

  return (
    <main className="rb">
      <h1>ReactBits preview</h1>
      <p className="rb-intro">17 candidate components in the BoardPrep colours. Tap, hover or press Replay. Nothing here is used on the real screens yet.</p>
      <div className="rb-grid">
        <Demo n={1} title="Split Text" note="Page titles, letter by letter." replay>
          {(k) => <SplitText key={k} text="Study smart" tag="h3" splitType="chars" effect="rise" trigger="load" className="rb-big" color={C.cream} />}
        </Demo>
        <Demo n={2} title="Count Up" note="Streak, XP and scores." replay>
          {(k) => (
            <p key={k} className="rb-big" style={{ color: C.yellow }}>
              <CountUp to={1280} separator="," duration={2} trigger="load" /> XP
            </p>
          )}
        </Demo>
        <Demo n={3} title="Shiny Text" note="Small labels like Today." replay>
          {(k) => <ShinyText key={k} text="Today's question" color={C.yellow} shineColor={C.cream} speed={2.5} />}
        </Demo>
        <Demo n={4} title="Blur Text" note="Greeting and subtitles." replay>
          {(k) => <BlurText key={k} text="Hi Aarav, ready to practise?" animateBy="words" trigger="load" delay={120} className="rb-big" color={C.cream} />}
        </Demo>
        <Demo n={5} title="Gradient Text" note="Section headings.">
          {() => (
            <GradientText colors={[C.yellow, C.orange, C.cream]} animationSpeed={6}>
              <span className="rb-big">Practice</span>
            </GradientText>
          )}
        </Demo>
        <Demo n={6} title="Text Type" note="Typing tagline under the title.">
          {() => <TextType text={["Solve one question a day.", "Revise your weak topics.", "Beat your streak."]} typingSpeed={55} pauseDuration={1400} loop />}
        </Demo>
        <Demo n={7} title="Animated Content" note="Sections slide in." replay>
          {(k) => (
            <AnimatedContent key={k} trigger="mount" distance={40} duration={0.8} stagger={0.12}>
              <div className="rb-row">
                <span className="rb-mini">Papers</span>
                <span className="rb-mini">Mocks</span>
                <span className="rb-mini">Revision</span>
              </div>
            </AnimatedContent>
          )}
        </Demo>
        <Demo n={8} title="Fade Content" note="Lists and result rows." replay>
          {(k) => (
            <FadeContent key={k} trigger="mount" effect="focus" duration={1.2}>
              <p className="rb-big" style={{ fontSize: "1.4rem" }}>Your results are ready</p>
            </FadeContent>
          )}
        </Demo>
        <Demo n={9} title="Star Border" note="Answer button.">
          {() => (
            <StarBorder color={C.yellow} trailColor={C.orange} duration={4} backgroundColor={C.navy} textColor={C.cream}>
              Answer
            </StarBorder>
          )}
        </Demo>
        <Demo n={10} title="Glare Hover" note="Practice cards. Tap or hover.">
          {() => (
            <GlareHover width="100%" height="110px" background={C.navy} borderColor={C.blue} borderRadius="18px" glareColor={C.cream}>
              <strong style={{ color: C.cream }}>Mock tests</strong>
            </GlareHover>
          )}
        </Demo>
        <Demo n={11} title="Click Spark" note="Sparks where you tap.">
          {() => (
            <ClickSpark sparkColor={C.yellow} sparkCount={10} sparkRadius={26}>
              <div className="rb-pad">
                <span className="rb-mini">Tap anywhere in this box</span>
              </div>
            </ClickSpark>
          )}
        </Demo>
        <Demo n={12} title="Electric Border" note="Frame for the question popup.">
          {() => (
            <ElectricBorder color={C.yellow} borderRadius={18} speed={1} chaos={0.12}>
              <div style={{ padding: "1.2rem 1.4rem", borderRadius: 18, background: C.navy, color: C.cream }}>Today&apos;s question</div>
            </ElectricBorder>
          )}
        </Demo>
        <Demo n={13} title="Squish Switch" note="Theme switch.">
          {() => (
            <div className="rb-row">
              <SquishSwitch checked={on} onChange={setOn} trackOnColor={C.yellow} ariaLabel="Light theme" />
              <span>{on ? "Light" : "Dark"}</span>
            </div>
          )}
        </Demo>
        <Demo n={14} title="Rubber Segment" note="Class 10 / Class 12.">
          {() => <RubberSegment items={["Class 10", "Class 12"]} defaultValue="Class 10" thumbColor={C.yellow} activeTextColor={C.navyDeep} aria-label="Class" />}
        </Demo>
        <Demo n={15} title="Warm Tooltip" note="Streak and XP tips. Hover, or press and hold on a phone.">
          {() => (
            <WarmTooltipGroup>
              <div className="rb-row">
                <WarmTooltip content="5 day streak">
                  <button type="button" className="rb-mini" style={{ color: C.orange }}>
                    Streak
                  </button>
                </WarmTooltip>
                <WarmTooltip content="1,280 XP">
                  <button type="button" className="rb-mini" style={{ color: C.yellow }}>
                    XP
                  </button>
                </WarmTooltip>
              </div>
            </WarmTooltipGroup>
          )}
        </Demo>
        <Demo n={16} title="Lattice Loader" note="Loading results.">
          {() => <LatticeLoader label="Loading your results" pattern="spiral" color={C.yellow} />}
        </Demo>
        <Demo n={17} title="Counter" note="Mock-test timer digits.">
          {() => (
            <>
              <Counter value={num} fontSize={40} textColor={C.yellow} />
              <div className="rb-row">
                <button type="button" className="rb-replay" onClick={() => setNum((v) => v + 137)}>
                  +137
                </button>
                <button type="button" className="rb-replay" onClick={() => setNum((v) => Math.max(0, v - 91))}>
                  -91
                </button>
              </div>
            </>
          )}
        </Demo>
      </div>
    </main>
  );
}
