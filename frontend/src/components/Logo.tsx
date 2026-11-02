import "@/styles/logo.css";

/*
 * The BoardPrep logo: a ring with a spark as its tail, a Q for the Question of the day.
 * The mark stands alone, with no name beside it. "nav" is the top bar size, "splash" the large one,
 * and "onColor" is for use on the orange sign-in header.
 */
export default function Logo({ size = "nav", onColor = false }: { size?: "nav" | "splash"; onColor?: boolean }) {
  return (
    <span className={`logo-lockup size-${size}${onColor ? " on-color" : ""}`} role="img" aria-label="BoardPrep">
      <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <defs>
          <mask id="logo-q-gap">
            <rect width="64" height="64" fill="#fff" />
            <circle cx="49" cy="49" r="11" fill="#000" />
          </mask>
        </defs>
        <circle cx="30" cy="30" r="19" fill="none" strokeWidth="8" mask="url(#logo-q-gap)" style={{ stroke: "var(--lm-ring)" }} />
        <path d="M49 38l2.600 7.400L59 48l-7.400 2.600L49 58l-2.600-7.400L39 48l7.400-2.600z" style={{ fill: "var(--lm-spark)" }} />
      </svg>
    </span>
  );
}
