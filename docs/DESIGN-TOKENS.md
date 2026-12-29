# Design tokens

Source: `Tokens.dc.html` from the supplied design export. The interface is Arabic and RTL.

## Typography

| Role | Family | Size / weight |
| --- | --- | --- |
| Display | Alexandria | 40px / 700; 22px / 700 |
| Body | IBM Plex Sans Arabic | 14px / 400; labels 12px / 400 |
| Buttons | IBM Plex Sans Arabic | 14px / 600 |

## Colour

| Token | Dark | Light |
| --- | --- | --- |
| Background | `#0F0F12` | `#FFFFFF` |
| Surface | `#1C1C21` | `#F5F4F2` |
| Text | `#F7F5F4` | `#17171A` |
| Muted text | `#A3A3AD` | `#5F5F68` |
| Border | `#2C2C33` | `#E6E4E1` |
| Accent text | `#FF8A6B` | `#B23A1C` |
| Accent | `#F4714F` | `#F4714F` |
| On accent | `#1A0B07` | `#1A0B07` |

## Shape and spacing

- Radius: `sm 10`, `md 14`, `lg 24`, `pill 999`.
- Spacing scale: `4, 8, 12, 16, 24, 32, 48`.
- Minimum touch target: `44px`.
- Motion: `180ms cubic-bezier(0.2, 0, 0, 1)`; honour `prefers-reduced-motion`.

## Layout tokens

- `--sidebar-width: 236px` — desktop feature rail.
- `--player-width: 340px` — persistent player column, shown only while something is playing.
- `--content-max-width: 1320px` — main content canvas.
- Breakpoints: `760px` (mobile), `1180px` (tablet/desktop rail switch).
- Z-index scale: scrim `28`, mini player `29`, mobile nav `30`, overlays `50`.

## Implementation

- Tokens: `src/libs/ui/styles/tokens.css` (dark + `:root[data-theme='light']`).
- Tailwind mapping: `src/libs/ui/styles/tailwind.css`.
- Reset, scrollbars and motion: `src/libs/ui/styles/global.css`.
- Primitives: `src/libs/ui/components/*` exported from `src/libs/ui/index.ts`.
- Feature CSS consumes the tokens; never raw hex for new UI.

## Interface rules

- One primary accent action per surface; secondary actions use outline/ghost.
- Mobile: floating bottom nav + mini player above safe area; 44px touch targets; 16px inputs.
- Desktop: expanded RTL sidebar on the right, search field in the top bar, content canvas in the middle, player column on the left only while playing.
- Arabic display headings use `text-wrap: balance`; timecodes are `dir="ltr"`.
- Motion is 160–320ms ease-out and must respect `prefers-reduced-motion`.
