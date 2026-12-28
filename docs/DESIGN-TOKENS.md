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

## Implementation

The tokens live in `src/styles.css` as CSS custom properties, with the light palette under
`:root[data-theme='light']`.
