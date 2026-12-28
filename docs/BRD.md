# Audiobooks Platform: BRD & PRD

Yousef · Draft v0.1 · 29 December 2026

## 1. Summary

A web-based audiobook platform, mobile-first and responsive. Listeners browse books and albums, play them chapter by chapter in a custom player, and keep favorites and bookmarks. Admins manage the catalogue from a simple dashboard. Auth, database, file storage and server logic all run on Supabase.

Assumptions to confirm: the service is free in v1, only admins upload content, the team owns or has licensed all audio and covers, and the v1 interface is English.

## 2. Business requirements (BRD)

### 2.1 Problem and opportunity

Long-form audio is hard to follow in generic players: listeners lose their place, can’t save moments, and can’t queue a series. The product solves this with chapters, saved progress, bookmarks and albums.

### 2.2 Objectives and success measures

The targets below are proposed starting points, measured over the first three months.

| Objective | Measure | Target |
| --- | --- | --- |
| Get visitors listening | Sign-ups who play a chapter in their first session | 60% |
| Keep them coming back | Week-4 listener retention | 25% |
| Make listening reliable | Play attempts that start without error | 99% |
| Make it feel fast | Median time from pressing play to audio | Under 1.5 s |
| Keep publishing easy | Time to publish a 10-chapter book, excluding upload | Under 10 min |

### 2.3 Users

| Role | Needs |
| --- | --- |
| Guest | Browse the catalogue and decide whether to sign in |
| Listener | Play, resume, queue, favorite and bookmark |
| Admin | Add books, chapters and albums, control what is published, see basic numbers |

### 2.4 Scope

**In v1:** Google sign-in, catalogue, book and album pages, search and genre filter, custom player, saved progress, favorites, bookmarks, admin dashboard.

**Not in v1:** payments and subscriptions, ratings and reviews, offline download, native mobile apps, user uploads, social features, AI transcripts or synced text, recommendations engine.

### 2.5 Constraints and risks

| Risk | Impact | Response |
| --- | --- | --- |
| Publishing audio without rights | Takedowns, legal exposure | Record the rights source per book; only publish cleared titles |
| Audio bandwidth and storage costs | Bills grow with listening | Encode speech at 64 to 96 kbps mono MP3 or AAC; monitor egress monthly |
| Links copied and shared | Content leaks | Private bucket with short-lived signed URLs; this deters but is not DRM |
| Mobile browser audio limits | Playback stops or controls behave differently | One persistent audio element, Media Session API, early testing on iOS Safari and Android Chrome |

## 3. Product requirements (PRD)

Priority: P0 is required for launch, P1 should ship in v1, P2 can follow.

### 3.1 Authentication

| ID | Requirement | Priority |
| --- | --- | --- |
| AUTH-1 | Sign in and out with Google through Supabase Auth | P0 |
| AUTH-2 | A profile is created on first sign-in (name, avatar, role = listener) | P0 |
| AUTH-3 | Guests can browse; pressing play, favorite or bookmark asks them to sign in, then returns them to the same page | P0 |
| AUTH-4 | Only admins can open the dashboard, enforced in the database and not only in the UI | P0 |

### 3.2 Catalogue

| ID | Requirement | Priority |
| --- | --- | --- |
| CAT-1 | Home shows a featured banner, continue listening, genres, new books and albums | P0 |
| CAT-2 | Book page shows cover, title, author, narrator, description, genres, total duration and the chapter list | P0 |
| CAT-3 | Album page shows its books in a set order, with play all | P0 |
| CAT-4 | Search by title, author or narrator | P1 |
| CAT-5 | Filter by genre | P1 |

### 3.3 Player

| ID | Requirement | Priority |
| --- | --- | --- |
| PLY-1 | Play, pause, seek, and skip back 15 s or forward 30 s | P0 |
| PLY-2 | Next and previous chapter; previous restarts the chapter if more than 3 s have played | P0 |
| PLY-3 | Mini player stays at the bottom across navigation without interrupting audio; it expands to a full Now Playing view | P0 |
| PLY-4 | Queue panel: see, reorder, remove and jump to items | P0 |
| PLY-5 | Playing a book queues its chapters; playing an album queues all chapters of all its books in order | P0 |
| PLY-6 | Add a chapter or book as next or last in the queue | P1 |
| PLY-7 | Shuffle keeps the current chapter and shuffles the rest; turning it off restores the original order | P1 |
| PLY-8 | Repeat off, repeat queue, repeat chapter | P0 |
| PLY-9 | Speed from 0.75x to 2x, remembered per user | P1 |
| PLY-10 | Volume and mute on desktop; on iOS the device buttons control volume | P1 |
| PLY-11 | Sleep timer: 15, 30, 45, 60 minutes or end of chapter | P2 |
| PLY-12 | Lock screen and headset controls through the Media Session API | P1 |
| PLY-13 | Keyboard shortcuts: space for play or pause, arrows to seek | P2 |
| PLY-14 | Waveform seek bar, drawn from peaks stored at upload, with a plain bar as fallback | P2 |

### 3.4 Progress, favorites and bookmarks

| ID | Requirement | Priority |
| --- | --- | --- |
| LIB-1 | Save position every 10 s and on pause, seek, chapter change and tab hide | P0 |
| LIB-2 | Resume a book from the last chapter and position on any device | P0 |
| LIB-3 | Favorite and unfavorite books | P0 |
| LIB-4 | Bookmark the current moment with an optional note | P0 |
| LIB-5 | Tapping a bookmark plays from that moment | P0 |
| LIB-6 | Library page with tabs: continue listening, favorites, bookmarks | P0 |

### 3.5 Admin dashboard

| ID | Requirement | Priority |
| --- | --- | --- |
| ADM-1 | Create, edit and delete books, with cover upload and draft or published status | P0 |
| ADM-2 | Upload several chapter files at once with progress and retry; duration is read automatically | P0 |
| ADM-3 | Rename and drag to reorder chapters | P0 |
| ADM-4 | Create albums, add and order books, publish | P0 |
| ADM-5 | Manage authors, narrators and genres | P1 |
| ADM-6 | Choose the featured book or album on Home | P1 |
| ADM-7 | Overview: counts of books, chapters, users and plays, plus top books | P2 |

### 3.6 Key acceptance criteria

- A listener who closes the tab mid-chapter and returns on another device resumes within 10 s of where they stopped.
- Audio keeps playing while the listener moves between any two pages.
- At the end of a chapter the next one starts on its own, following the repeat and shuffle settings.
- A draft book and its audio cannot be reached by a listener, even through a direct API call.
- A non-admin cannot write to catalogue tables or change their own role.
- A failed chapter upload can be retried without re-uploading the others.

### 3.7 Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Largest content appears within 2.5 s on a mid-range phone on 4G; cover images are resized and lazy-loaded |
| Security | Row Level Security on every table; service role key only in server code |
| Accessibility | WCAG 2.1 AA: keyboard reachable, labelled controls, visible focus, sufficient contrast |
| Browsers | Current Chrome, Safari, Firefox and Edge, including iOS and Android |
| Privacy | Store only name, email, avatar and listening data; allow account deletion |

## 4. Technical outline

### 4.1 Supabase services

| Service | Use |
| --- | --- |
| Auth | Google OAuth |
| Postgres | All data, search, Row Level Security |
| Storage | Public `covers` bucket, private `audio` bucket; resumable uploads for chapters |
| Edge Functions | Only where server logic is needed, such as account deletion |

The front end is open. A sensible default is Next.js with TypeScript, with a single audio element and player state held above the router.

### 4.2 Data model

| Table | Main columns |
| --- | --- |
| profiles | id (auth user), name, avatar\_url, role, playback\_speed |
| books | id, title, slug, description, cover\_path, author\_id, narrator\_id, language, status, rights\_note, published\_at |
| chapters | id, book\_id, title, position, audio\_path, duration\_sec, peaks |
| authors, narrators, genres | id, name |
| book\_genres | book\_id, genre\_id |
| albums | id, title, slug, description, cover\_path, status |
| album\_books | album\_id, book\_id, position |
| favorites | user\_id, book\_id, created\_at |
| bookmarks | id, user\_id, chapter\_id, position\_sec, note, created\_at |
| progress | user\_id, chapter\_id, position\_sec, completed, updated\_at |
| play\_events | id, user\_id, chapter\_id, started\_at |
| featured | id, book\_id or album\_id, position |

The queue, shuffle and repeat settings live in the browser and are not synced across devices in v1.

### 4.3 Access rules

| Data | Guest | Listener | Admin |
| --- | --- | --- | --- |
| Published books, chapters, albums | Read | Read | Full |
| Drafts | None | None | Full |
| Own favorites, bookmarks, progress | None | Full | Own only |
| Own profile | None | Read, edit except role | Same |
| Audio files | None | Signed URL for published chapters | Full |

The player requests a signed URL lasting a few hours when a chapter is about to play, and requests a new one if it expires.

## 5. Design brief

### 5.1 Direction

Take the mood and layout ideas from the two references, with original branding, icons and artwork.

| From the dark mobile reference | From the light desktop reference |
| --- | --- |
| Near-black surfaces and a coral accent | Slim icon sidebar and generous white space |
| Large rounded cards and pill chips | Three-column grids for books |
| Circular progress around the cover | Persistent right-hand player panel |
| Waveform seek bar and big round play button | Compact progress bars on owned books |

Proposed decision: one coral accent in both themes, replacing the yellow, so light and dark read as one product. Prices, cart and star ratings in the desktop reference are left out because they are outside v1.

### 5.2 Screens

| Screen | Notes |
| --- | --- |
| Home | Banner, continue listening, genre chips, book rows, albums |
| Explore | Search, genre filter, results grid |
| Book | Cover, details, favorite, play, chapter list |
| Album | Header, ordered books, play all |
| Now Playing | Cover with progress ring, waveform, controls, speed, bookmark, queue |
| Queue | Drawer on mobile, side panel on desktop |
| Library | Continue listening, favorites, bookmarks |
| Sign in | Google button |
| Admin | Overview, books list, book editor with chapter upload, album editor, taxonomy |

Every screen needs loading, empty and error states.

### 5.3 Prompts for Claude Design

Attach both reference images to the first prompt, then run the others in the same project.

**Prompt 1: foundations and Home**

> Design a web audiobook platform, mobile-first and responsive. Use the attached images as mood and layout inspiration only; create original branding and placeholder covers. Coral accent, dark theme (near-black surfaces) and light theme (white, airy). Rounded cards, pill chips, clear type. First define colors, type, spacing and core components. Then design Home at 390px (dark) and 1440px (light): featured banner, continue listening with progress, genre chips, book row, albums. Mobile has a bottom nav with a mini player above it. Desktop has a slim icon sidebar and a persistent right player panel.

**Prompt 2: player**

> Using the same system, design Now Playing on mobile and desktop: cover inside a circular progress ring, waveform seek bar, elapsed and total time, shuffle, previous, back 15s, large play/pause, forward 30s, next, repeat (off, queue, chapter), speed, sleep timer, bookmark. Also design the mini player and a queue drawer with drag to reorder.

**Prompt 3: browse and library**

> Design Book, Album, Explore, Library (continue listening, favorites, bookmarks) and Sign in with Google. Include empty, loading and error states, and the sign-in prompt a guest sees on pressing play.

**Prompt 4: admin**

> Design a simple, dense, light-theme admin dashboard: overview stats, books table with draft/published status, book editor with cover upload and multi-file chapter upload (progress, retry, reorder), album editor with ordered books, and authors, narrators and genres.

## 6. Delivery plan

| Milestone | Contents | Done when |
| --- | --- | --- |
| M1 Design | Design system and all screens | Screens approved |
| M2 Foundation | Schema, access rules, Google sign-in | Access rules tested |
| M3 Admin | Books, chapters, uploads, albums | A real book is published |
| M4 Listening | Catalogue, player, progress | Resume works across devices |
| M5 Library and launch | Favorites, bookmarks, search, device testing | All P0 items pass |

## 7. Open questions

1. What is the product name, and is there an existing brand?
2. Do you need Arabic and right-to-left layout at launch? This affects the design from the first screen.
3. Will it stay free, or should the data model prepare for subscriptions?
4. Are albums admin-curated only, or can listeners make their own playlists and save them?
5. Should guests get a free sample chapter?
6. Where does the content come from, and who clears the rights?
