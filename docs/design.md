# BoardPrep: Design

Version 2.0

## 1. Direction

A modern, student-friendly learning product that still feels calm and clear for study. Doodle illustrations sit in the background. Layouts are clean, with strong headings and readable questions.

## 2. Colour palette (final)

Dark is the primary theme. Palette from the Dribbble shot "AI Agent Mobile App UI Animation for Automation Platform" (vino_costa for Roobinium, https://dribbble.com/shots/27502216): black, deep reds, a glowing orange, a sand tone and a muted grey. All colours live as CSS variables in `frontend/src/styles/tokens.css`. Never write raw colour values in components. The token names from the first (navy and yellow) palette are kept, so only the values changed.

| Token | Hex | Use |
|---|---|---|
| `--navy-deep` (`--bg`) | `#000000` | page background, text on orange |
| `--navy` (`--surface`) | `#140605` | cards and panels, warm near-black |
| `--blue` | `#640300` | fills and tinted boxes, deep red |
| `--cream` (`--ink`) | `#F6E7D6` | text and links (a lightened sand) |
| `--sand-tone` | `#E9BC8D` | secondary text, soft highlights |
| `--ember` | `#990B00` | deep red glow |
| `--yellow` | `#EA5A15` | hero orange: primary buttons, ribbon, progress, correct answers |
| `--orange` | `#E83A2A` | weak topics, wrong answers, low time, warnings (lightened from `#CC2600` for text contrast) |
| `--smoke` | `#65605D` | muted grey |

Glass: panels are translucent warm near-black with a blur, a faint orange wash in the top corner, an orange-tinted border and a light inner top edge. A black page with orange glows sits behind the study-desk photo.

Rules:
- Text on orange uses the page colour (`--navy-deep`), never white.
- Correct and wrong answers always show a word as well as the colour.
- A light theme uses the same token names (`--paper` colours).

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

## 7. Components (build once, reuse)

Header, sidebar, page heading, buttons, form fields, cards, subject card, question card, progress bar, timer, question navigator, confirm dialog, empty state, skeleton loader, toast.

## 8. Motion

Small and fast: hover and focus feedback, page fade, progress bars, success feedback after submit. Respect `prefers-reduced-motion`.

## 9. Responsive and accessible

Works on phone, tablet and laptop with no sideways scrolling. Semantic HTML, labelled fields, keyboard navigation, visible focus, enough contrast, and never colour alone for correct/incorrect.

## 10. Copy rules

No em dashes. No "It's not X, it's Y" phrasing. Short, plain sentences.


