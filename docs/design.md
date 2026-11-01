# BoardPrep: Design

Version 2.0

## 1. Direction

A modern, student-friendly learning product that still feels calm and clear for study. Doodle illustrations sit in the background. Layouts are clean, with strong headings and readable questions.

## 2. Colour palette (final)

Dark is the primary theme. Base palette: https://colorhunt.co/palette/0107360d1c4222396ffcf1d0, plus yellow and orange accents. All colours live as CSS variables in `frontend/src/styles/tokens.css`. Never write raw colour values in components.

| Token | Hex | Use |
|---|---|---|
| `--navy-deep` (`--bg`) | `#010736` | page background |
| `--navy` (`--surface`) | `#0D1C42` | cards and panels |
| `--blue` | `#22396F` | fills and tinted boxes |
| `--cream` (`--ink`) | `#FCF1D0` | text, links, and a soft gradient shade behind the page |
| `--yellow` | `#FFC83D` | highlights, primary buttons, ribbon, progress, correct answers |
| `--orange` | `#FF7F32` | weak topics, wrong answers, low time, warnings |

Rules:
- Text on yellow and orange uses the page colour (`--navy-deep`), never white.
- Correct and wrong answers always show a word as well as the colour.
- The background shade is a faint cream linear gradient, fixed behind the page. Keep it subtle.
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


