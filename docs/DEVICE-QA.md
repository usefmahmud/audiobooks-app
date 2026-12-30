# Real-device QA checklist

Status: **not yet run on physical devices** — fill each row with device/OS/browser/build and evidence (screen recording or screenshot path).

## Test matrix

| Device | OS | Browser | Build | Status |
|---|---|---|---|---|
| iPhone SE (375×667) | iOS 16+ | Safari + installed PWA | production | not tested |
| iPhone 14/15 (390×844) | iOS 17+ | Safari + installed PWA | production | not tested |
| Pixel 7 (412×915) | Android 14+ | Chrome + installed PWA | production | not tested |
| Small Android (360×800) | Android 8/API 26 | Chrome | production | not tested |

## Playback

- [ ] First play works after a fresh visit (autoplay policy).
- [ ] Pause/resume, speed, skip intervals, previous/next, chapter auto-advance.
- [ ] Waveform seek and skip buttons respect RTL directions.
- [ ] Audio continues with screen locked for 30+ minutes.
- [ ] Lock-screen/notification controls: play, pause, next, previous, seek.
- [ ] Incoming call/other audio interrupts and resumes correctly.
- [ ] Headphone unplug pauses; Bluetooth route change works.
- [ ] Signed URL expiry does not break a long chapter or the next chapter.

## Offline

- [ ] Download a book on Wi-Fi and confirm size/state.
- [ ] Turn on airplane mode and cold-start the app.
- [ ] Play a downloaded chapter from the downloads tab.
- [ ] Remove download and confirm storage is freed.
- [ ] Offline library/catalogue shell still renders cached content.

## Auth / session

- [ ] Google sign-in opens system browser and returns to the app/PWA.
- [ ] Magic link from Gmail/Outlook opens the app and signs in.
- [ ] Session restores after force-quit/reopen.
- [ ] Sign-out clears session and redirects safely.

## UI / PWA

- [ ] RTL next/previous icons and mini-player swipes match the Arabic direction.
- [ ] Safe areas: top notch/status bar and bottom home indicator; no clipped controls.
- [ ] 44px touch targets; no tap highlight; no accidental text selection.
- [ ] PWA install, splash, icon, theme-color, update prompt.
- [ ] 200% text zoom and 320px reflow; keyboard-safe forms.
- [ ] No horizontal overflow on 390/375/360 widths.

## Analytics

- [ ] Production tracker requests succeed over HTTPS (no mixed content/CORS).
- [ ] SPA pageview on navigation (no double counting).
- [ ] Sample custom events land under `audiobooks-app-henna.vercel.app`.
- [ ] Recorder replay/heatmap sample works; sign-in/admin are excluded.
- [ ] No tracking errors in console.

## Notes

- Chromium headless/CDP checks are automated in `e2e/`; this checklist covers physical Safari/Chrome differences.
- Record failures as separate bug branches from `dev`.
