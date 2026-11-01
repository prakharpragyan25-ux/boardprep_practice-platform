# BoardPrep: Design

Version 2.0

## 1. Direction

A modern, student-friendly learning product that still feels calm and clear for study. Doodle illustrations sit in the background. Layouts are clean, with strong headings and readable questions.

## 2. Colour palette (final)

Dark theme. Six colours, all defined as CSS variables in `frontend/src/styles/tokens.css`. Never write raw colour values in components.

| Token | HSL | Use |
|---|---|---|
| `--bg` | `hsl(215 22% 7%)` | page background |
| `--surface` | `hsl(215 18% 12%)` | cards and panels |
| `--ink` | `hsl(40 30% 93%)` | text |
| `--emerald` | `hsl(156 72% 46%)` | main buttons, progress, answered questions, correct answers |
| `--blue` | `hsl(212 80% 66%)` | links, current question, timer, input focus |
| `--copper` | `hsl(22 62% 58%)` | warnings, low time, wrong answers |

Supporting tones: `--ink-soft`, `--ink-muted`, `--line`, `--emerald-hover`, `--blue-text`.

Rules:
- Text on emerald and copper uses `--on-emerald` / `--on-copper` (the page colour), never white.
- Correct and wrong answers always show an icon and a word as well as the colour.
- A light theme may be added later using the same token names.

## 3. Typography

- Headings: Dx Brutalist (Behance free font). **Open item:** the font file and its licence must be added to `frontend/public/fonts/`.
- Body: a readable font that is not Inter, Geist or Space Grotesk. **Open item:** to be chosen with the owner.
- Questions use a comfortable size and line height; legibility comes before decoration.

## 4. Illustration

Hand-drawn doodle style as background art, supplied as SVG in `frontend/src/assets/`. Keep it light behind content so text stays readable.

## 5. Strictly avoid

Harsh gradients, pure white backgrounds, rainbow colouring, heavy drop shadows, liquid glass, purple-and-black schemes, radial orbs, neon, basic pastels, default Lucide icons, emojis as icons, default Inter/Geist/Space Grotesk, sparkle icons, animated arrows, hover animation on everything, three feature cards in a row, coloured left stripes on cards, bento grids, terminal mockups, pricing tiers, generic soft rounded corners, dot grid backgrounds, em dashes, "It's not X, it's Y" copy, checkmark bullet lists, fake testimonials.

Always include: skeleton loaders, Terms of Service, Privacy Policy, and a real product demo.

## 6. Screens

- **Login and OTP:** BoardPrep branding, email field, request code, code entry, resend countdown, clear errors, back button.
- **Student dashboard:** welcome, continue learning, quick actions (previous-year papers, mock tests, revision, results), question of the day, performance overview, recommended revision, recent activity.
- **PYQs:** class, subject, chapter, year and type filters; question list; marks and source label; reveal answer.
- **Test screen:** title, instructions, timer, question navigator, answered/unanswered/review indicators, submit with confirmation. No animation during a test.
- **Results:** score, percentage, counts, question review, topic performance, suggested topics, next actions.
- **Revision sheets:** pick class, subject, chapter, format; readable output.
- **Teacher:** overview, question bank, add/edit question, build and preview tests, class performance by topic.

## 7. Components (build once, reuse)

Header, sidebar, page heading, buttons, form fields, cards, subject card, question card, progress bar, timer, question navigator, confirm dialog, empty state, skeleton loader, toast.

## 8. Motion

Small and fast: hover and focus feedback, page fade, progress bars, success feedback after submit. Respect `prefers-reduced-motion`.

## 9. Responsive and accessible

Works on phone, tablet and laptop with no sideways scrolling. Semantic HTML, labelled fields, keyboard navigation, visible focus, enough contrast, and never colour alone for correct/incorrect.

## 10. Copy rules

No em dashes. No "It's not X, it's Y" phrasing. Short, plain sentences.


