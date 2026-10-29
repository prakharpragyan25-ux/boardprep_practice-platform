# BoardPrep: Design

Version 2.0

## 1. Direction

A modern, student-friendly learning product that still feels calm and clear for study. Doodle illustrations sit in the background. Layouts are clean, with strong headings and readable questions.

## 2. Colour palette (confirmed source: Color Hunt)

https://colorhunt.co/palette/790d16e5d3aff5efe1aec4d4

| Token | Hex | Use |
|---|---|---|
| `--color-primary` | `#790D16` | headings, primary buttons, key accents |
| `--color-sand` | `#E5D3AF` | cards, highlights |
| `--color-cream` | `#F5EFE1` | page background (no pure white) |
| `--color-sky` | `#AEC4D4` | secondary panels, charts |

All colours live in CSS variables in `frontend/src/styles/tokens.css`. No raw hex values in components. Do not put white text on `--color-sky` or `--color-sand`; use `--color-primary` or a dark text colour so contrast stays accessible.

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
- **Student dashboard:** welcome, continue learning, quick actions (PYQs, mock tests, revision tests, revision sheets), question of the day, performance overview, recommended revision, recent activity.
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
