# PROJECT_CONTEXT.md — MangaBD

> **Status:** Round 20 Complete (Mobile Hero 3D Cover Plate & Navbar Clearance)  
> **Last Updated:** 2026-12-26  
> **Owner:** Mehedi  
> **Role Structure:** PM (external AI) → Lead Engineer (codebase agent)

---

## 1. Identity (LOCKED)
- **Product Name:** MangaBD
- **Purpose:** Bengali & English manga reading platform with Google Auth, bookmarks, Telegram CDN image hosting, and targeted Telegram chapter broadcast notifications.
- **Target Production Firebase Project:** `mangabd-prod` (Business Google Account, Firestore Native mode, region `asia-south1`).

## 2. Stack (LOCKED)
- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript 5
- **Styling:** Tailwind CSS v4 + Radix UI / shadcn primitives + `lucide-react` + `framer-motion`
- **Database & Auth:** Firebase Auth (Google OAuth) + Cloud Firestore (Client SDK + Firebase Admin SDK)
- **Image Hosting & Notifications:** Telegram Bot API (`@bong_manga_bot`) — Private Storage Channel (CDN) + Main Channel Broadcast + Targeted User DMs
- **Deployment Target:** Vercel (HTTPS production)

## 3. Architecture (LOCKED)
- **Web App (Next.js):** Handles reader UI, Google login, bookmarks, admin panel, and server-side API routes.
- **Telegram Private Storage Channel:** Admin uploads chapter images via `/api/telegram/upload` → server sends to Telegram Private Channel → stores immutable `file_id`s in Firestore `chapters` subcollection.
- **Image Proxy (`/api/image/[fileId]`):** Streams images from Telegram server-side without exposing `TELEGRAM_BOT_TOKEN` or `file_path`, with 45-minute in-memory `file_path` TTL cache + `Cache-Control: public, max-age=31536000, immutable`.
- **Account Linking:** Authenticated user clicks **Connect Telegram** → `POST /api/telegram/link-token` creates 10-minute single-use token → user opens `https://t.me/<bot>?start=link_<token>` → `/api/telegram/webhook` verifies `X-Telegram-Bot-Api-Secret-Token`, links `telegramChatId` to `users/{uid}`, and deletes token.
- **Broadcasts:** Admin publishes chapter → `POST /api/telegram/broadcast` posts to Main Channel and sends rate-limited DMs (20/batch, 1s delay) only to linked users with `notificationsEnabled: true` who bookmarked that manga (or all linked users for global announcements).

## 4. Security Invariants (LOCKED)
1. **Zero secrets in client code or git & controlled writes:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `FIREBASE_ADMIN_*` must stay server-only and never be committed. Admin লেখা client SDK দিয়ে হলেও চলবে যদি `firestore.rules`-এ `isAdmin()` + schema validation enforced থাকে।
2. **Admin-only mutations:** `/api/telegram/upload` and `/api/telegram/broadcast` must strictly require verified admin authorization (`admins/{uid}`).
3. **Webhook authentication:** `/api/telegram/webhook` must verify `X-Telegram-Bot-Api-Secret-Token` (mandatory in production, `503` if unset).
4. **Single-use expiring link tokens:** `telegramLinkTokens` must expire (10 min) and be invalidated atomically inside `runTransaction`; client read/write completely blocked.
5. **No Telegram URL leakage:** `/api/image/[fileId]` must never leak `file_path` or `bot_token` to the browser.
6. **No Adult Content Uploads:** Adult content upload is strictly prohibited; adult mode remains feature-flagged OFF (`NEXT_PUBLIC_ENABLE_ADULT_MODE=false`).

## 5. Environment Variables (LOCKED)
*(Names and locations only — never store values here.)*

### Client-side (`NEXT_PUBLIC_*` — Vercel & `.env.local`)
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` *(optional)*
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_ENABLE_ADULT_MODE` *(default `false`)*
- `NEXT_PUBLIC_FACEBOOK_URL` *(optional)*
- `NEXT_PUBLIC_TELEGRAM_URL` *(optional)*
- `NEXT_PUBLIC_TELEGRAM_BOT_URL` *(optional)*

### Server-side (Secrets — Vercel & `.env.local` ONLY)
- `FIREBASE_ADMIN_PROJECT_ID`
- `FIREBASE_ADMIN_CLIENT_EMAIL`
- `FIREBASE_ADMIN_PRIVATE_KEY` *(single-line PEM with literal `\n`)*
- `FIREBASE_ADMIN_DATABASE_ID` *(optional named DB override)*
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_BOT_USERNAME`
- `TELEGRAM_STORAGE_CHANNEL_ID`
- `TELEGRAM_BACKUP_STORAGE_CHANNEL_ID` *(optional backup mirror channel)*
- `TELEGRAM_MAIN_CHANNEL_ID`
- `TELEGRAM_WEBHOOK_SECRET`

## 6. Roadmap (LOCKED)
- **Round 1:** Codebase & Security Audit + Business Firebase Migration Guide *(Completed)*
- **Round 1.5:** `PROJECT_CONTEXT.md` + `.gitignore` verification + Baseline GitHub Push *(Current)*
- **Round 2:** Security & UX Fixes (`S1`–`S7`, `U1`–`U3`), Branding cleanup, Adult-flag tasks *(Pending PM trigger)*
- **Round 3+:** Production cutover (`mangabd-prod` + Vercel + Webhook + Smoke Test), Monetization / Premium unlock (if approved by PM)

## 7. Rules (LOCKED)
- সেশন শুরুতে `git fetch` করে `HEAD` vs `origin` মিলাও; `.git` না থাকলে থামো, রিপোর্ট করো — নতুন টোকেনে re-clone হবে।
- **Dual-Push & Mirror Workflow (LOCKED):** Business repo `origin` (`https://github.com/mangabd/mangabd.git`) হলো **source of truth**, এবং personal private repo `mirror` (`https://github.com/iskultri-scans/mangabd.git`) হলো **deploy-only mirror** (personal Vercel অ্যাকাউন্ট `iskultri-scans`-এর সাথে connected থাকায় `mirror`-এ push হলেই auto-deploy ট্রিগার হয়)। প্রতিটি commit অবশ্যই দুই remote-এ (`origin` + `mirror`) push করতে হবে এবং কখনো `.git/config`-এ token সেভ রাখা যাবে না।
- **Commit Author Identity (LOCKED):** প্রতি সেশনে প্রতিটি commit অবশ্যই repo মালিকের identity-তে করতে হবে: `git config user.name "mangabd"` এবং `git config user.email "mangabd99@gmail.com"` (অন্য author যেমন `mahady1212` দিলে Vercel Hobby + private repo auto-deploy ব্লক হয়)।
- Adult কনটেন্ট আপলোড নিষেধ।
- Never fabricate code or deployment state; verify against the actual repository.
- Never print secrets (tokens, private keys, service account JSON, API keys) in chat, commits, or docs.
- Update Decision Log & Changelog after every completed round.

---

## 8. Complete Folder Tree & Key File Responsibilities

```text
.
├── .env.example                          # Template for required environment variables (no secrets)
├── .gitignore                            # Ignores node_modules, .next, .env*.local, service account JSONs
├── PROJECT_CONTEXT.md                    # Single source of truth for PM & Lead Engineer
├── firebase-applet-config.json           # AI Studio provisioned client Firebase config (dev fallback)
├── firebase-blueprint.json               # Firestore entity schemas & collection paths
├── firestore.indexes.json                # Firestore composite index definitions
├── firestore.rules                       # Firestore security rules
├── next.config.ts                        # Next.js configuration (images, headers)
├── package.json                          # Dependencies & npm scripts
├── public/                               # Static assets, PWA manifest, service worker, icons
├── scripts/                              # Seed & Firebase verification helper scripts
└── src/
    ├── middleware.ts                     # Route middleware
    ├── app/
    │   ├── layout.tsx                    # Root layout, fonts, providers, metadata
    │   ├── page.tsx                      # Home page
    │   ├── admin/                        # Admin dashboard pages (manga, chapters, announcements, requests)
    │   ├── api/
    │   │   ├── admin/session/route.ts    # Admin session cookie management
    │   │   ├── image/[fileId]/route.ts   # Telegram CDN streaming image proxy with immutable cache
    │   │   └── telegram/
    │   │       ├── broadcast/route.ts    # Admin-only Main Channel + bookmark-targeted DM broadcast
    │   │       ├── link-token/route.ts   # User Telegram link status, token generation, unlink
    │   │       ├── notify/route.ts       # Legacy/simple Telegram notification endpoint
    │   │       ├── upload/route.ts       # Admin-only multi-image uploader to Telegram Private Channel
    │   │       └── webhook/route.ts      # Telegram Bot webhook (/start link_<token>, /stop, /start)
    │   ├── blog/                         # Announcements / blog pages
    │   ├── bookmarks/                    # User bookmarks page
    │   ├── browse/                       # Filterable manga catalog
    │   ├── dmca/                         # DMCA policy page
    │   ├── genre/                        # Genre listing pages
    │   ├── login/                        # User/Admin login page
    │   ├── manga/                        # Manga detail & chapter list pages
    │   ├── read/[slug]/[chapter]/page.tsx# Internal vertical-scroll chapter reader (/api/image/[fileId])
    │   ├── requests/                     # Community manga request board
    │   └── search/                       # Search page
    ├── components/
    │   ├── admin/ChapterManager.tsx      # Admin chapter form: multi-image batched upload + internal reader fallback
    │   ├── layout/TelegramConnectCard.tsx# User profile card: Connect/Disconnect Telegram + notifications toggle
    │   ├── layout/UserMenu.tsx           # Desktop user dropdown embedding TelegramConnectCard
    │   ├── layout/MobileMenu.tsx         # Mobile drawer embedding TelegramConnectCard
    │   ├── manga/ChapterList.tsx         # Chapter list linking Read button to /read/{slug}/{chapter} or external readLink
    │   ├── manga/MangaReaderModal.tsx    # Legacy modal reader component
    │   └── ui/                           # Reusable UI primitives
    ├── context/                          # React contexts (Auth, Bookmark, ContentMode, Notification, Theme)
    ├── hooks/                            # Custom hooks (useDebounce, usePagination, use-mobile, use-toast)
    └── lib/
        ├── auth.ts                       # Admin session cookie verification helper
        ├── config.ts                     # Site config, social links, admin email allowlist
        ├── firebase.ts                   # Firebase Client SDK singleton (Auth + Firestore)
        ├── firebase-admin.ts             # Firebase Admin SDK singleton (newline-safe private key, DB selection)
        ├── firestore.ts                  # Client-side Firestore CRUD helpers & TypeScript interfaces
        ├── server-auth.ts                # Server-side Bearer ID token & admin authorization helpers
        ├── site-url.ts                   # Canonical site URL normalizer
        └── telegram.ts                   # Telegram Bot API client (upload, 45m TTL cache, proxy stream, broadcast, DMs)
```

---

## 9. Firestore Schema

| Collection Path | Fields & Types |
| :--- | :--- |
| `/manga/{mangaId}` | `title: string`, `titleBn?: string`, `slug: string`, `description?: string`, `coverImage: string`, `bannerImage?: string`, `genres: string[]`, `author?: string`, `artist?: string`, `status: 'ongoing'\|'completed'\|'hiatus'`, `rating?: number`, `totalChapters?: number`, `language: 'en'\|'bn'`, `readLink?: string`, `featured?: boolean`, `trending?: boolean`, `isAdult?: boolean`, `createdAt: Timestamp`, `updatedAt: Timestamp` |
| `/manga/{mangaId}/chapters/{chapterId}` | `mangaId: string`, `title: string`, `chapterNumber: number`, `readLink: string`, `pages?: Array<{ pageNumber: number, fileId: string }>`, `createdAt: Timestamp` |
| `/genres/{genreId}` | `name: string`, `slug: string`, `mangaCount?: number` |
| `/announcements/{announcementId}` | `title: string`, `titleBn?: string`, `content: string`, `contentBn?: string`, `type: 'announcement'\|'upcoming'\|'update'`, `mangaId?: string`, `coverImage?: string`, `releaseDate?: Timestamp`, `createdAt: Timestamp`, `updatedAt: Timestamp` |
| `/upcomingReleases/{upcomingReleaseId}` | `title: string`, `titleBn?: string`, `mangaId?: string`, `mangaSlug?: string`, `coverImage?: string`, `releaseDate: Timestamp`, `description?: string`, `createdAt: Timestamp` |
| `/notifications/{notificationId}` | `title: string`, `titleBn?: string`, `message: string`, `messageBn?: string`, `type: 'new_manga'\|'new_chapter'\|'announcement'`, `mangaId?: string`, `mangaSlug?: string`, `createdAt: Timestamp` |
| `/users/{userId}` | `email?: string`, `displayName?: string`, `telegramChatId?: string\|null`, `telegramUsername?: string\|null`, `telegramLinkedAt?: Timestamp\|null`, `notificationsEnabled?: boolean`, `telegramBlocked?: boolean`, `updatedAt?: Timestamp` |
| `/users/{userId}/bookmarks/{bookmarkId}` | `mangaId: string`, `title: string`, `titleBn?: string`, `slug: string`, `coverImage: string`, `rating?: number`, `status?: string`, `totalChapters?: number`, `language?: string`, `genres?: string[]`, `bookmarkedAt?: Timestamp` |
| `/telegramLinkTokens/{tokenId}` | `userId: string`, `email?: string\|null`, `displayName?: string\|null`, `used: boolean`, `createdAt: Timestamp`, `expiresAt: Timestamp` *(Server-only)* |
| `/broadcastLogs/{logId}` | `type: 'chapter'\|'announcement'`, `mangaId?: string`, `title: string`, `channelSent: boolean`, `dmTargeted: number`, `dmSent: number`, `dmFailed: number`, `createdAt: Timestamp` *(Server write, Admin read)* |
| `/requests/{requestId}` | `mangaTitle: string`, `mangaTitleBn?: string`, `description: string`, `requestedBy: string`, `status: 'pending'\|'approved'\|'completed'\|'rejected'`, `upvotes: number`, `upvotedBy: string[]`, `adminNote?: string`, `createdAt: Timestamp`, `updatedAt: Timestamp` |

---

## 10. API Route Contracts

| Route | Method | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `/api/telegram/upload` | `GET` | Public | None | `{ configured, maxFileSizeMB: 4, maxFilesPerRequest: 1 }` |
| `/api/telegram/upload` | `POST` | Admin (`Bearer` or session cookie) | `multipart/form-data` (`files`/`file`, `startPage?`, `caption?`) | `{ ok, count, pages: [{ pageNumber, filename, fileId, fileUniqueId, fileSize, mimeType, proxyUrl }] }` |
| `/api/image/[fileId]` | `GET` | Public | Path param `fileId` (`^[A-Za-z0-9_-]{10,200}$`) | Binary image stream + `Cache-Control: public, max-age=31536000, immutable` |
| `/api/telegram/link-token` | `GET` | Authenticated User (`Bearer`) | None | `{ ok, linked, telegramUsername, notificationsEnabled, botUsername, adminConfigured }` |
| `/api/telegram/link-token` | `POST` | Authenticated User (`Bearer`) | None | `{ ok, token, deepLink, command, expiresInSeconds: 600 }` |
| `/api/telegram/link-token` | `DELETE` | Authenticated User (`Bearer`) | None | `{ ok, linked: false }` |
| `/api/telegram/webhook` | `POST` | Header `X-Telegram-Bot-Api-Secret-Token` | Telegram `Update` JSON | `{ ok: true }` (always 200 on handled updates to prevent Telegram retry loops) |
| `/api/telegram/broadcast` | `POST` | Admin (`Bearer` or session cookie) | JSON `{ type, mangaId?, title, message, url?, coverImage?, tag?, buttonLabel?, sendToChannel?, sendDMs? }` | `{ ok, channelSent, channelError?, dmTargeted, dmSent, dmFailed }` |
| `/api/admin/session` | `POST`/`DELETE` | Admin | Session token / logout | Sets or clears `mangabd-session` HTTP-only cookie |

---

## 11. Known Bugs & Fix Status (Round 2 Queue)

### Known Bugs
1. Dev environment mismatch: Client SDK points to `forward-mesh-7xctm` while local Admin SDK service account points to `nexusplay` (which has no `(default)` Firestore database yet → `5 NOT_FOUND`). Resolved permanently by migrating both to `mangabd-prod`.
2. Webhook is currently unset (`url: ""`) until production Vercel URL is live.

### Security & UX Fix Tracker (Round 2 Completed)
| ID | Category | Status |
| :--- | :--- | :--- |
| `S1` | Admin verify via `admins/{uid}` (60s cache) + remove hardcoded emails | `done` |
| `S2` | Firebase Admin `verifyIdToken()` + signed `mangabd-session` cookie only | `done` |
| `S3` | Mandatory `TELEGRAM_WEBHOOK_SECRET` in production (`503` if unset) | `done` |
| `S4` | Remove `memoryLinkTokens` & silent code-5 masking → explicit `503` | `done` |
| `S5` | Atomic link token consume inside Firestore `runTransaction` | `done` |
| `S6` | Server upload cap `4MB` + `1` file per request | `done` |
| `S7` | `firestore.rules` `isAdmin()` = `admins/{uid}` only (ready for PM review) | `done` |
| `U1` | Branding unified to `MangaBD` (`package.json`, `SITE_CONFIG`, `mangabd-session`) | `done` |
| `U2` | Adult mode gated OFF via `SITE_CONFIG.features.adultModeEnabled` (default `false`) | `done` |
| `U3` | Client uploader: per-page, concurrency 3, retry 2, resume/partial-merge, >3.5MB WebP compress | `done` |

---

## 12. Smoke Test Checklist (B11)
- [ ] Google Login works on production Vercel URL
- [ ] **Connect Telegram** opens `@bong_manga_bot` deep link
- [ ] Pressing **Start** in Telegram returns *"Account Connected!"*
- [ ] `users/{uid}` in `mangabd-prod` Firestore has `telegramChatId` & `telegramUsername`, and `telegramLinkTokens/{token}` is deleted
- [ ] Admin Panel uploads a 5-page chapter with progress bar and saves 5 `fileId`s to Firestore
- [ ] Manga Reader loads all 5 pages cleanly via `/api/image/<fileId>`
- [ ] Self-broadcast posts to Main Channel and sends DM to bookmarked linked account

---

## 13. Decision Log & Changelog

### Decision Log
- **2026-11-17:** Approved Next.js + Firebase Firestore + Telegram CDN/Broadcast decoupled architecture.
- **2026-11-18:** Decided to migrate from personal Firebase project to dedicated Business Firebase project `mangabd-prod` (`asia-south1`) + Vercel deployment.
- **2026-11-19:** Established `PROJECT_CONTEXT.md` as single source of truth for PM ↔ Lead Engineer workflow; completed Round 2 security, upload, and branding hardening.
- **2026-11-19 (P2 Reminder):** P2 premium ফিচার ইমপ্লিমেন্ট করার সময় `firestore.rules`-এর `hasOnly` whitelist-এ `isPremium` / `unlock` ফিল্ডগুলো যোগ করতে হবে।
- **2026-11-19 (Vote Cap Note):** `requests` collection-এ `upvotedBy.size() <= 500` ক্যাপ আছে (৫০০ ভোটের পর upvote বন্ধ — গ্রহণযোগ্য)।
- **2026-11-22 (Mirror Auto-Deploy):** Decided to keep `mangabd/mangabd` (`origin`) as business source of truth and `iskultri-scans/mangabd` (`mirror`) as deploy-only private mirror for Vercel auto-deploy; all commits must be dual-pushed to `origin` and `mirror`.
- **2026-11-23 (Round 4 — Internal Reader):** Added dedicated public reader route `/read/[slug]/[chapter]` rendering Telegram CDN pages via `/api/image/[fileId]` with next-2-page preloading and retry, while preserving external `readLink` fallback for legacy/external chapters.
- **2026-11-23 (Round 5 — Audit, Restore & Polish):** Unified `/admin/chapters` by reusing `<ChapterManager />`, upgraded metadata auto-fill to public multi-source cascade (`Jikan/MAL → AniList → MangaDex`) with inline title lookup, cleaned up leftover `ISKULTRIP` branding/cookies, and added client JPEG compression fallback, Telegram `429` retry + `AbortSignal.timeout`, atomic `runTransaction` request upvotes, and auto-polling in `TelegramConnectCard`.
- **2026-11-23 (Commit Identity Rule):** Locked commit author identity to repo owner (`mangabd <mangabd99@gmail.com>`) to prevent Vercel Hobby + private repo deployment blocks triggered by mismatched commit authors.
- **2026-11-23 (Round 6 — Seamless Reader & Speed):** Removed inter-page bars/borders/gaps in `/read/[slug]/[chapter]` (`flex-col gap-0`, `line-height: 0`, `block w-full h-auto`), switched pages 1–2 to `loading="eager"` with 3-page lookahead preload, and added `s-maxage=31536000` edge caching + `ETag`/`Last-Modified` pass-through in `/api/image/[fileId]`.
- **2026-11-23 (Round 7 — Image Protection & Branding):** Added download-deterrent reader protection (`draggable={false}`, contextmenu/drag/callout block, scroll-safe transparent overlay `div`), optional default-ON `"MangaBD"` canvas watermark on chapter upload, public/free-reading `/api/image/[fileId]` unchanged, and unified swappable `MangaBD` SVG/PNG branding across header, favicon, PWA icons, and OG image.
- **2026-11-23 (Round 8 — Watermark & Batch Upload Hotfix):** Extracted `src/lib/chapter-upload.ts` with 10s canvas/`toBlob` timeout + silent fallback to non-watermarked original/compressed image, HEIC/unsupported format skip & WebP alpha white-matte handling, explicit canvas/bitmap memory cleanup, 60s per-page stuck-guard, and per-file failure UI reporting while keeping concurrency 3, retry 2, 4MB cap, and default-ON watermark toggle.
- **2026-11-26 (Round 9 — Client/Server Timeout Alignment):** Aligned client fetch timeout (`90s`) and stuck-guard (`180s`) above Vercel `maxDuration = 60` and Telegram server upload timeout (`45s`), reduced upload concurrency `3 → 2` (keeping `retry 2`), added `3s` cooldown on timeout-abort retries, classified `failedPages` reasons (`timeout`, `HTTP 4xx/5xx`, `parse error`), and added safe-retry notice (`"ছবি চ্যানেলে যেতে পারে, retry নিরাপদ"`).
- **2026-12-25 (Round 10 — Complete 2026 UI Redesign, Full UI Sweep & Reader Pinch-Zoom Fix):** Completed structural 2026 redesign across public pages, reader surfaces, modals/drawers/overlays, shared UI, and Admin console using Pure Deep Ink (`#060608`) / Light (`#F7F7F5`), razor hairline dividers (`var(--border-hairline)`), `.ink-display-crimson` / Surgical Crimson (`#E11D48`), 3D poster deck aesthetic, frosted hairline glass overlays, and pill/capsule controls; completed Final UI Sweep (0 `--accent-glow` remaining outside `globals.css`), added `src/app/loading.tsx` and `src/app/error.tsx`, and confirmed pinch-zoom `touch-auto` in both readers while keeping all backend/locked files, upload invariants, and unused components untouched.
- **2026-12-25 (Round 11 — Pro Reader Controls & Global Admin-SDK Comments API):** Added distraction-free auto-hide floating chrome, razor-thin crimson scroll progress bar, persisted `ReaderSettingsSheet` (width/fit, canvas tone, night brightness 60–100%, page gap toggle), `ChapterJumpSheet`, high-contrast end CTA, and global end-of-chapter `ChapterReviewSection` powered by Admin-SDK `/api/comments` (`chapterReviews` collection, index-free GET with server sort, Bearer-verified POST with 60s cooldown & 3-per-chapter limit, atomic transaction PATCH helpful toggle, and owner/admin DELETE) without modifying `firestore.rules`.
- **2026-12-25 (Round 12 — SVG Chapter End Cap):** Added lightweight inline SVG `ChapterEndCap.tsx` directly below the final chapter page and above the Next Chapter CTA & `ChapterReviewSection` with scroll-triggered line-draw/fade-in animation (`IntersectionObserver` + `prefers-reduced-motion`) and dynamic `TO BE CONTINUED` / `UP TO DATE` states.
- **2026-12-25 (Round 13 — Kinetic Letter-by-Letter MangaBD Loader):** Upgraded global `src/app/loading.tsx` to a pure-CSS Server Component loader featuring staggered `M a n g a` / crimson `B D` ink-rise wave animation, dual-theme light shimmer sweep, pulsing `BrandMark` diamond halo, sweeping `#E11D48` hairline progress beam, and `prefers-reduced-motion` static fallback.
- **2026-12-26 (Round 14 — Telegram Speed Upgrade & Backup Channel Auto-Failover):** Added mobile-sharp client compression (`1080px` max width, WebP `0.80` preferred with safe fallback), 40-min LRU `globalThis` `file_path` cache + deterministic `ETag`/`304` + immutable CDN caching in `/api/image/[fileId]`, 5-page reader preload, optional `TELEGRAM_BACKUP_STORAGE_CHANNEL_ID` dual-mirror upload with automatic `?fb=` failover, and backward-compatible `backupFileId` stored inside `pages[]` with zero `firestore.rules` changes.
- **2026-12-26 (Round 15 — Telegram WebP Upload 200 Response Hotfix):** Fixed `Telegram upload failed (200)` on `.webp` uploads by adding `disable_content_type_detection: 'true'` on `sendDocument`, extracting `file_id` across `document`, `sticker`, `animation`, and largest `photo` in both upload and backup mirror helpers, and surfacing real `error_code`, `description`, and diagnostic keys when no `file_id` is returned.
- **2026-12-26 (Round 16 — Smart 429 Auto-Retry & Pacing):** Added server-side Telegram `429` auto-retry (`retry_after <= 15s`, wait `retry_after + 0.5s` inside 52s route budget), proper HTTP `429` response with `Retry-After` & `retryAfterSeconds`, non-blocking backup mirror `429` handling, client-side adaptive pacing after 18 pages (or after a `429`), shared cross-worker `429` cooldown (`retryAfterSeconds + 1s`, safe clamped) with paused `180s` stuck-guard timer, and calm UI wait indicator in `ChapterManager.tsx`.
- **2026-12-26 (Round 17 — Premium Telegram Broadcast Poster Cards):** Upgraded chapter and new-series Telegram broadcasts to native `sendPhoto` + HTML `<blockquote>` cards with safe escaping, 1024-char caption fitting, hashtags, canonical `site-url.ts` URLs, dual-row inline keyboards (`📖 এখনই পড়ুন` + `📚 সব চ্যাপ্টার`), single-button manga cards (`📚 বিস্তারিত দেখুন ও পড়ুন`), server-side Firestore metadata auto-enrichment in `/api/telegram/broadcast`, and automatic `sendPhoto → sendMessage` fallback.
- **2026-12-26 (Round 18 — Dynamic 1200×630 OG Share Cards):** Added built-in `next/og` `ImageResponse` cards for root (`/`), series (`/manga/[slug]`), and chapter reader (`/read/[slug]/[chapter]`) using Deep Ink `#060608` + Surgical Crimson `#E11D48`, rounded cover poster with 3.5s safe fetch & monogram fallback, English-safe Satori typography, and server `generateMetadata` wrappers without touching reader `page.tsx`, Telegram routes, or `firestore.rules`.
- **2026-12-26 (Round 19 — Hero/Trending/Detail Cover Priority Fix):** Verified and hardened `coverImage` priority on front poster plates across `HeroBanner.tsx`, `TrendingSection.tsx`, and `MangaDetail.tsx` with `.trim()` guards, removed redundant `backdropSrc` fallback expression, and keyed the hero 3D plate `<Image>` by `activeManga.id`; backdrops remain `bannerImage || coverImage`.
- **2026-12-26 (Round 20 — Mobile Hero 3D Cover Plate & Navbar Clearance):** Added a compact non-overlapping 3D collector cover plate (`w-[116px] min-[420px]:w-[130px] sm:w-[152px]`, `aspect-[2/3]`) on mobile/tablet portrait in `HeroBanner.tsx` paired cleanly with metadata below the search bar (desktop `lg+` layout unchanged), removed non-`lg` `max-h-[820px]` clamp, and increased stage top padding (`pt-24 sm:pt-28 lg:pt-32`) so the inline search bar always clears the fixed header.
- **2026-12-27 (Round 21 — Local-First Reading History, Continue Reading & Read/Unread Marks):** Added SSR-safe `src/lib/reading-history.ts` (max 100 series, $0 Firestore reads), reader open/debounced-scroll tracking in `/read/[slug]/[chapter]`, compact `ContinueReadingSection.tsx` rail on homepage (hidden when empty), `Continue Ch. X` primary button in `MangaDetail.tsx`, and subtle check/dimmed read states in `ChapterList.tsx` while keeping all reader invariants, API routes, and `firestore.rules` untouched.
- **2026-12-27 (Round 22 — SEO & Security Hardening):** Replaced static `public/robots.txt` with dynamic `src/app/robots.ts`, upgraded `src/app/sitemap.ts` (`revalidate = 3600`, encoded slugs, genres, blog, capped recent chapters, removed `/login`), added escaped JSON-LD (`ComicSeries`, `BreadcrumbList` + `ComicIssue`) and missing `alternates.canonical` layouts (`/`, `/browse`, `/search`, `/genre/[slug]`, `/blog`), hardened `next.config.ts` headers (HSTS, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, dropped `X-XSS-Protection` & `api.jikan.moe`), updated webhook secret check (`crypto.timingSafeEqual`) & exact `/stop` regex, removed raw `uid` from public `/api/comments` GET in favor of `isOwner`, added same-origin CSRF checks to `/api/admin/session`, and removed unused template `src/app/api/route.ts`.
- **2026-12-27 (Round 23 — Exact-Page Auto-Resume Fix):** Fixed Continue Reading / `Continue Ch. X` always opening at Page 1 by passing `?page=<lastPage>`, isolating `totalPages` fallback per chapter in `src/lib/reading-history.ts`, guarding `saveReadingProgress` while resuming, eager-loading pages around the target index, re-aligning scroll as earlier lazy images decode (cancelled immediately on user interaction), and showing a 4s `"Resumed at Page X"` + `"Start from Page 1"` pill without touching any reader invariants, API routes, or `firestore.rules`.
- **2026-12-27 (Round 24 — Pixel-Exact Auto-Resume `lastPageOffsetRatio`):** Added optional clamped `lastPageOffsetRatio` (`0..1`) in `src/lib/reading-history.ts` (100% backward compatible), measured exact viewport-top page ratio during scroll (debounced 600ms + immediate flush on `pagehide` and `visibilitychange` `hidden`), restored exact panel offset (`pageTop - headerOffset + pageHeight * ratio`, `behavior: 'auto'`) locked via `ResizeObserver` + `onImageSettled` + retries (released immediately on user interact), and reset `offsetRatio: 0` on `"Start from Page 1"` while preserving all reader invariants, `/api/**`, and `firestore.rules`.
- **2026-12-27 (Round 25 — Sprint 3: PWA Speed, Free-Tier Optimization & Reader Polish):** Bumped `public/sw.js` to `mangabd-v4` with bounded `mangabd-media-v4` cache (max 150 entries, `.webp`/`.avif` + Telegram `/api/image/` 200 image caching), batched bookmark checks in `/api/telegram/broadcast`, added safe public CDN caching (`s-maxage=30, stale-while-revalidate=60`, `Vary: Authorization`) on unauthenticated `/api/comments` GET, migrated `getStats()` to `getCountFromServer()`, paused `TelegramConnectCard` polling when `document.hidden`, capped `/api/manga/{search,detail,slug}` caches at 200 entries (LRU/TTL), and added `aspect-ratio` CLS reservation + `←`/`→` chapter shortcuts in `/read/[slug]/[chapter]` while preserving all locks and `lastPageOffsetRatio`.
- **2026-12-27 (Round 26 — Official Logo & PWA Icon Suite):** Cleaned bottom-right corner with `#07070A` from the uploaded official MangaBD emblem, generated seamless full-bleed & maskable PNG icons (`192×192`, `512×512` `any` + `maskable`, `180×180` `apple-touch-icon`, `32×32` `favicon` + `.ico`, plus legacy icon sizes) in `public/brand/` and `public/icons/`, updated `mangabd-mark.svg` & `src/app/icon.svg`, switched `BrandLogo.tsx` to `/brand/mangabd-mark.png` (crisp in dark/light themes), split `manifest.json` `any` vs `maskable` entries (`#07070A` / `#E11D48`), wired favicons in `src/app/layout.tsx`, and bumped `public/sw.js` to `mangabd-v5` without touching API, reader, or `firestore.rules`.
- **2026-12-27 (Round 27 — Official Social Links Defaults):** Set official MangaBD Facebook (`https://www.facebook.com/share/1G4XemYRX8/`) and Telegram (`https://t.me/manga_bd`) URLs as defaults in `src/lib/config.ts` (overridden by `NEXT_PUBLIC_FACEBOOK_URL` / `NEXT_PUBLIC_TELEGRAM_URL` when set), updated 4 outdated `https://t.me/mangabd` demo links in `src/lib/demo-catalog.ts`, and verified `Footer.tsx`, `MobileMenu.tsx`, `HomeContent.tsx`, `NotificationBell.tsx`, `ShareButtons.tsx`, and `WelcomeSection.tsx` already use `SITE_CONFIG.social.*` with `target="_blank" rel="noopener noreferrer"` and zero `#` placeholders.

### Changelog
- **2026-11-17:** Implemented Telegram CDN upload, streaming image proxy, account linking (token + webhook), targeted broadcast APIs, and UI integrations (`TelegramConnectCard`, `ChapterManager`, `MangaReaderModal`).
- **2026-11-18:** Completed full Round 1 Audit Report (A1–A9) and Business Firebase Migration Guide (B1–B11).
- **2026-11-19:** Created `PROJECT_CONTEXT.md`, verified `.gitignore`, pushed baseline commit to `mangabd/mangabd`, and completed Round 2 security + upload + branding fixes.
- **2026-11-19 (Round 2.5):** Google OAuth only (removed email/password auth), `DELETE /api/admin/session` on signOut, 24h session cookie expiry, clean `config.ts` defaults, removed unused `next-auth`/`uuid`/`z-ai-web-dev-sdk`, added `NEXT_PUBLIC_ENABLE_ADULT_MODE` to `.env.example`, updated `PROJECT_CONTEXT.md`.
- **2026-11-19 (Round 3):** Hardened `firestore.rules` (`requests` 1-UID-1-vote + symmetric unvote, `isValidBookmark` optional `titleBn`, `users` create blocks `telegramUsername`/`telegramBlocked`), enforced non-null Bearer token in admin client callers, added internal reader `readLink` fallback in `ChapterManager`.
- **2026-11-19 (Round 3.5):** Fixed `addChapter`/`addBookmark`/`addRequest` to use `serverTimestamp()` and clean types (removed `chapters[0].createdAt` copy, `undefined as unknown as never` hacks, and `bookmarkedAt: null as any`), documented 500-vote cap in `PROJECT_CONTEXT.md`.
- **2026-11-20:** Updated `firebase-applet-config.json` for `mangabd-prod` (`(default)` DB), added `firebase.json`, and deployed `firestore.rules` + `firestore.indexes.json` to `mangabd-prod`.
- **2026-11-22:** Configured `mirror` remote (`iskultri-scans/mangabd`) and documented the dual-push auto-deploy workflow in `PROJECT_CONTEXT.md`.
- **2026-11-23 (Round 4):** Added `/read/[slug]/[chapter]` vertical-scroll reader (sticky chapter nav, lazy-load + next-2-page preload, page numbers, retry on error, external fallback), updated `ChapterList` + `MangaDetail` Read buttons to route hosted chapters to `/read/{slug}/{chapter}`, and updated `ChapterManager` `effectiveReadLink` fallback to `/read/{slug}/{chapter}`.
- **2026-11-23 (Round 5):**
  - `B1`: Refactored `/admin/chapters` to reuse `<ChapterManager />` (Telegram CDN multi-page upload, compression, retry, resume, `/api/telegram/broadcast`, optional external link, quick series picks + `?q=` redirect to Add Manga) and fixed `4MB` error message in `/api/telegram/upload`.
  - `B2`: Upgraded `/api/manga/search`, `/api/manga/detail`, `src/lib/jikan.ts`, `MangaForm.tsx`, and `/admin/manga/add` with `Jikan (MAL) → AniList → MangaDex` cascade, open-by-default search on Add Manga, debounced title auto-fill, and manual fallback.
  - `B3`: Rewrote `README.md` for MangaBD (Adult Mode OFF, Google-only, Telegram CDN, internal reader), cleaned `scripts/*.js` branding, fixed `admin/layout.tsx` signOut to clear `mangabd-session`, aligned `src/app/page.tsx` cookies (`mangabd-*` + `adultModeEnabled`), and hid disabled adult toggle in `MobileMenu.tsx`.
  - `B4`: Added WebP→JPEG(+scale) fallback in `ChapterManager`, `429` `retry_after` + `AbortSignal.timeout` in `src/lib/telegram.ts`, atomic `runTransaction` in `upvoteRequest` (`src/lib/firestore.ts`), and background auto-poll + focus/visibility refresh in `TelegramConnectCard.tsx`.
- **2026-11-23 (Commit Identity Fix):** Documented mandatory git commit identity (`mangabd <mangabd99@gmail.com>`) in `PROJECT_CONTEXT.md` rules and changelog.
- **2026-11-23 (Round 6):** Seamless vertical reader (`gap-0`, `leading-[0]`, `block w-full h-auto`, no per-page borders/captions), eager first-2-page loading + 3-page preload, and `s-maxage=31536000` + `ETag`/`Last-Modified` pass-through in `/api/image/[fileId]` and `src/lib/telegram.ts`.
- **2026-11-23 (Round 7):** Added reader image download deterrents (`.protected-page-img`, `draggable={false}`, contextmenu/drag block, scroll-safe transparent overlay `div`), default-ON subtle `"MangaBD"` canvas watermark on admin chapter upload, swappable `BrandLogo`/`BrandMark` (`/public/brand/mangabd-mark.svg`, `/public/logo.svg`, `/src/app/icon.svg`, regenerated PWA PNG icons & `og-default.png`), and migrated remaining `iskultrip-*` localStorage keys to `mangabd-*`.
- **2026-11-23 (Round 8 Hotfix):** Fixed 20+ page upload hang when watermark is ON via `src/lib/chapter-upload.ts`: 10s timeout on `createImageBitmap`/`canvas.toBlob` + silent fallback to original/compressed blob, HEIC/unsupported skip, WebP alpha white matte + canvas memory release, 60s per-page stuck-guard across retry 2, concurrency 3, and per-page failure UI list in `ChapterManager.tsx`.
- **2026-11-26 (Round 9 Hotfix):** Fixed client-vs-server false upload failures: `ATTEMPT_FETCH_TIMEOUT_MS = 90s`, `PAGE_STUCK_TIMEOUT_MS = 180s`, `UPLOAD_CONCURRENCY = 2`, `export const maxDuration = 60` on `/api/telegram/upload`, `TELEGRAM_UPLOAD_TIMEOUT_MS = 45s`, `3s` timeout-abort retry cooldown, explicit `timeout`/`HTTP 4xx/5xx`/`parse error` diagnostics in `failedPages`, and safe-retry UI notice.
- **2026-12-25 (Round 10 — 2026 UI Redesign, Full UI Sweep & Pinch-Zoom Fix):**
  - **Core & Public/Reader Redesign:** Deep Ink (`#060608`) / Light (`#F7F7F5`), razor hairlines (`var(--border-hairline)`), `.ink-display-crimson` / Surgical Crimson (`#E11D48`), 3D poster deck homepage with fluid mobile `clamp()` rank numerals, updated Manga detail, `/blog`, `/blog/[id]`, `/requests`, `/login`, `/bookmarks`, `/read/[slug]/[chapter]`, and Admin panel (`/admin/**`, `AdminSidebar`, `MangaForm`, `ChapterManager` file-picker button style, `/admin/requests` reject modal).
  - **Modals, Drawers & Shared UI Sweep:** Aligned `MobileMenu`, `NotificationBell`, `UserMenu`, `ContentModeToggle`, `AgeVerificationModal`, `TelegramConnectCard`, `PWAInstallPrompt`, `Navbar`, `ThemeToggle`, `ScrollToTop`, `Modal`, `Toast`, `CustomDropdown`, `Skeleton`, `EmptyState`, `Pagination`, `Badge`, `AdultBadge`, `BookmarkButton`, and `ShareButtons` to frosted hairline glass and capsule controls. Grep verified **0 `--accent-glow`** remaining in `src/` outside `src/app/globals.css` (`--border-color` remains only in intentionally untouched unused `ReadNowButton.tsx` and `WelcomeSection.tsx`).
  - **App Boundaries & Pinch-Zoom Fix:** Added `src/app/loading.tsx` and `src/app/error.tsx`; verified `touch-auto` (no `touch-pan-y`) on both `src/app/read/[slug]/[chapter]/page.tsx` and `src/components/manga/MangaReaderModal.tsx` while keeping seamless `gap-0`.
  - **Locked Scope & Verification:** Zero changes to `src/app/api/**`, `src/lib/**`, `src/context/**`, `src/middleware.ts`, `firestore.rules`, `firebase-applet-config.json`, `src/app/globals.css`, unused files (`WelcomeSection.tsx`, `ReadNowButton.tsx`, `LanguageBadge.tsx`, unused lowercase `src/components/ui/[a-z]*.tsx`), or `ChapterManager.tsx` upload invariants. Verified `npx tsc --noEmit`, `eslint .`, and production build all pass with **0 errors**.
- **2026-12-25 (Round 11 — Pro Reader Controls + Global `/api/comments` Reviews):**
  - **Pro Reader Controls:** Upgraded `/read/[slug]/[chapter]` with tap-to-hide floating frosted top/bottom chrome, razor-thin `#E11D48` scroll progress bar, `ReaderSettingsSheet.tsx` (`localStorage` key `mangabd-reader-settings-v1`), `ChapterJumpSheet.tsx`, and high-contrast Next Chapter + Back to Top end actions. Preserved `touch-auto`, `.protected-page-img`, `onContextMenu`/`onDragStart`, default `gap-0`/`leading-[0]`, lazy-load, 3-page preload, and per-page Retry.
  - **Global Reviews API (`src/app/api/comments/route.ts`):** Added Admin-SDK route backed by Firestore `chapterReviews` (`mangaSlug`, `chapterNumber`, `uid`, `displayName`, `photoURL`, `rating` 1–5, `text` max 600, `helpfulUids[]`, `createdAt`): public index-free `GET` (no email/private leak; server-side sort), auth-verified `POST` (60s cooldown & 3/chapter anti-spam cap), atomic `runTransaction` `PATCH` helpful toggle, and owner/admin `DELETE`.
  - **UI Integration & Locks:** Connected `ChapterReviewSection.tsx` via `apiReviewAdapter` (removed `localStorage` preview note, added confirmed owner/admin Delete button). `firestore.rules`, `firebase-applet-config.json`, `ChapterManager.tsx`, and reader invariants remain untouched; zero new packages added.
- **2026-12-25 (Round 12 — SVG Chapter End Cap):** Added `src/components/reader/ChapterEndCap.tsx` (inline ink-line/diamond SVG with subtle `#E11D48` accent glow, `IntersectionObserver` line-draw/fade-in animation, `prefers-reduced-motion` support, and `TO BE CONTINUED · চলবে...` / `UP TO DATE · নতুন চ্যাপ্টার আসছে...` status copy) and mounted it in `/read/[slug]/[chapter]` above the Next Chapter CTA without touching any reader or backend locks.
- **2026-12-25 (Round 13 — Kinetic MangaBD Loader):** Replaced `src/app/loading.tsx` with pure-CSS kinetic letter-by-letter `MangaBD` loader (`BrandMark` diamond halo, staggered `mangabd-ink-rise`, dual-theme `mangabd-shimmer-sweep`, `mangabd-progress-sweep`, `LOADING` caption, `role="status"`, `aria-label="Loading MangaBD"`, and `prefers-reduced-motion` support) and appended isolated keyframes to `src/app/globals.css` with zero edits to existing rules, backend, API, or reader files.
- **2026-12-26 (Round 14 — Telegram Speed Upgrade + Backup Channel Auto-Failover):**
  - **Speed Upgrade:** Updated `src/lib/chapter-upload.ts` (`1080px` max width downscale-only, WebP `0.80` preferred for files `> 450KB`, watermark/4MB/retry invariants intact), `src/lib/telegram.ts` (40-min LRU `globalThis` `file_path` cache), `/api/image/[fileId]` (deterministic weak `ETag` + `If-None-Match` `304`, `Cache-Control` & `CDN-Cache-Control` immutable), and `/read/[slug]/[chapter]` (preload `3 → 5`).
  - **Backup Mirror & Auto-Failover:** Added optional `TELEGRAM_BACKUP_STORAGE_CHANNEL_ID` env name (`.env.example`, `PROJECT_CONTEXT.md` §5), non-blocking server-side `sendDocument` `file_id` mirror with blob fallback in `src/lib/telegram.ts` + `/api/telegram/upload`, optional `backupFileId` inside `ChapterPage` (`pages[]` — 100% backward compatible, zero `firestore.rules` changes), `?fb=` failover with `X-Image-Failover: backup` in `/api/image/[fileId]` & reader URLs, and safe `Backup Channel: Configured / Not set` pill in `ChapterManager.tsx`.
  - **Verification:** `npx tsc --noEmit`, `eslint .`, and production build passed with **0 errors**; `firestore.rules`, `firebase-applet-config.json`, and all reader invariants preserved.
- **2026-12-26 (Round 15 — Telegram WebP Upload Hotfix):** Updated `src/lib/telegram.ts` to send `disable_content_type_detection: 'true'` with `sendDocument`, added `extractUploadedMedia()` (`document → sticker → animation → photo[last]`) for both `uploadImageToTelegram()` and `mirrorImageToTelegramBackup()`, added `formatTelegramUploadError()` to surface `error_code`/`description` and result keys on missing `file_id`, and verified `npx tsc --noEmit`, `eslint .`, and production build pass with **0 errors**. No changes to `firestore.rules` or reader invariants.
- **2026-12-26 (Round 16 — Smart 429 Auto-Retry & Pacing):**
  - **Server (`src/lib/telegram.ts`, `src/app/api/telegram/upload/route.ts`):** Added `extractRetryAfterSeconds()`, configurable `429` retry buffer (`+0.5s`) and cap (`<= 15s` within `52s` route budget) for primary uploads, HTTP `429` response with `Retry-After` header & `{ error, retryAfterSeconds }` JSON, and immediate warning-only skip on backup mirror `429`.
  - **Client (`src/lib/chapter-upload.ts`, `src/components/admin/ChapterManager.tsx`):** Added `RateLimitError`, adaptive pacing after 18 pages (`1.6s` / `2.6s` after `429`), shared cross-worker cooldown (`retryAfterSeconds + 1s`, clamped `2–60s`, up to 4 waits/page separate from `maxRetries`), paused `180s` stuck-guard during cooldown/pacing waits, and calm `"Telegram limit — waiting Xs..."` progress note. All existing upload, backup, `firestore.rules`, and reader invariants preserved.
- **2026-12-26 (Round 17 — Premium Telegram Broadcast Poster Cards):**
  - **Formatter & Fallback (`src/lib/telegram.ts`):** Added `toPublicTelegramUrl()` (via `site-url.ts`), safe Unicode hashtags (`#MangaBD` + series/genre), structured `chapter` / `manga` / `announcement` HTML `<blockquote>` templates, progressive pre-escape caption truncation (`<= 1024` chars for `sendPhoto`), `buildTelegramReplyMarkup()` inline keyboards, and automatic `sendPhoto → sendMessage` fallback (excluding `403` blocked).
  - **Routes & Caller (`src/app/api/telegram/broadcast/route.ts`, `src/app/api/telegram/notify/route.ts`, `src/app/admin/manga/add/page.tsx`):** Auto-enriched chapter broadcasts from Firestore `manga/{mangaId}` (`coverImage`, `titleBn`, `genres`, `slug`) without modifying `ChapterManager.tsx`, normalized `/read` & `/manga` URLs via `absoluteUrl()`, and passed full manga metadata on new series publish. Upload/storage/429 retry, `firestore.rules`, and reader files remain untouched.
- **2026-12-26 (Round 18 — Dynamic 1200×630 OG Share Cards):**
  - **Shared Renderer (`src/lib/og.tsx`):** Built Deep Ink `#060608` + Surgical Crimson `#E11D48` Satori card generator, safe JPEG/PNG/GIF cover fetcher (3.5s timeout, 3MB cap, monogram fallback so routes never 500), and Firestore metadata lookup (`Client → Admin → Demo`).
  - **OG Routes & Metadata:** Added `src/app/opengraph-image.tsx`, `src/app/manga/[slug]/opengraph-image.tsx`, `src/app/read/[slug]/[chapter]/opengraph-image.tsx`, and server `src/app/read/[slug]/[chapter]/layout.tsx` `generateMetadata`; updated `src/app/layout.tsx` and `src/app/manga/[slug]/page.tsx` to reference dynamic 1200×630 PNG cards with Bengali+English descriptions and `summary_large_image`. Reader `page.tsx`, `ChapterEndCap`, `ChapterReviewSection`, `/api/telegram/**`, `firestore.rules`, and `ChapterManager.tsx` remain untouched.
- **2026-12-26 (Round 19 — Cover Priority Cleanup):** Confirmed `HeroBanner.tsx`, `TrendingSection.tsx`, and `MangaDetail.tsx` already prioritized `coverImage` over `bannerImage`; cleaned up redundant `backdropSrc` in `HeroBanner.tsx` (lines 149–150, 364–365), added `key={activeManga.id}` on the hero 3D plate `<Image>`, and added `.trim()` + safe `bannerImage` fallback (only when `coverImage` is empty) in `HeroBanner.tsx`, `TrendingSection.tsx` (line 110), and `MangaDetail.tsx` (lines 59–60). Zero layout, CSS, API, reader, or `firestore.rules` edits.
- **2026-12-26 (Round 20 — Mobile Hero 3D Plate & Navbar Clearance):** Updated `src/components/home/HeroBanner.tsx` to render a compact 3D collector cover plate + side metadata row on `< lg` screens below the search bar (avoiding overlap with title, buttons, or `01` watermark while keeping `lg+` desktop plate intact) and increased hero top padding (`pt-24 sm:pt-28 lg:pt-32`, `lg:max-h-[820px]`) so the inline search bar stays fully clear below the fixed navbar on landscape/short viewports. No API, reader, `firestore.rules`, or other pages touched.
- **2026-12-27 (Round 21 — Reading History & Read/Unread Marks):** Added `src/lib/reading-history.ts` (`markChapterRead`, `saveReadingProgress`, `getMangaHistory`, `getContinueReadingList`, `clearReadingHistory`, safe JSON parse, 100-series cap, cross-tab & custom event sync), hooked instant read marking and 600ms debounced page-progress saving into `src/app/read/[slug]/[chapter]/page.tsx` (preserving previously saved `lastPage` on reopen before scroll and keeping all reader invariants intact), added `src/components/home/ContinueReadingSection.tsx` mounted in `HomeContent.tsx`, updated `MangaDetail.tsx` primary CTA to `Continue Ch. X`, and added subtle check badges + dimmed styling for read chapters in `ChapterList.tsx`. Zero `firestore.rules`, API, auth, upload, or Telegram changes.
- **2026-12-27 (Round 22 — SEO + Security Hardening):**
  - **SEO:** Added `src/app/robots.ts` (deleted `public/robots.txt`), upgraded `src/app/sitemap.ts` (`revalidate = 3600`, encoded slugs, `/genre/[slug]`, `/blog/[id]`, capped recent `/read/[slug]/[chapter]`, removed unused `where` & `/login`), added escaped JSON-LD (`ComicSeries` on `/manga/[slug]`, `BreadcrumbList` + `ComicIssue` on `/read/[slug]/[chapter]/layout.tsx`), and added `alternates.canonical` via `src/app/page.tsx` plus Server `layout.tsx` wrappers for `/browse`, `/search`, `/genre/[slug]`, and `/blog`.
  - **Security:** Hardened `next.config.ts` (HSTS, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, removed `X-XSS-Protection` & `api.jikan.moe`, deduped `allowedDevOrigins`), upgraded `src/app/api/telegram/webhook/route.ts` (`crypto.timingSafeEqual` with length guard & exact `/stop` regex), removed raw `uid` from `/api/comments` public responses (`isOwner: boolean` wired into `ChapterReviewSection.tsx`), added same-origin `Origin`/`Referer` CSRF validation to `/api/admin/session` `POST`/`DELETE`, and deleted unused template `src/app/api/route.ts`. All locked files (`firestore.rules`, `firebase-applet-config.json`, `ChapterManager.tsx`, reader `page.tsx`, `reading-history.ts`) preserved untouched.
- **2026-12-27 (Round 23 — Exact-Page Auto-Resume Fix):** Updated `ContinueReadingSection.tsx` and `MangaDetail.tsx` to append `?page=<lastPage>` when `lastPage > 1`; scoped `totalPages` fallback in `src/lib/reading-history.ts` to the same chapter; updated `src/app/read/[slug]/[chapter]/page.tsx` with `data-page` attributes, once-per-chapter `?page=` / history auto-scroll (`behavior: 'instant'`), eager loading around target page, `onImageSettled` + timed retries cancelled immediately on user interaction, `isResumingRef` guard against overwriting `lastPage`, and a 4s floating `"Resumed at Page X"` + `"Start from Page 1"` pill. Zero changes to `touch-auto`, `gap-0`, `.protected-page-img`, `onContextMenu`/`onDragStart`, `ChapterEndCap`, `ChapterReviewSection`, `/api/**`, or `firestore.rules`.
- **2026-12-27 (Round 24 — Pixel-Exact Auto-Resume `lastPageOffsetRatio`):** Added clamped optional `lastPageOffsetRatio?: number` (`0..1`) and `SaveReadingProgressInput.offsetRatio` to `src/lib/reading-history.ts` (preserving ratio on same-chapter `markChapterRead` and same-page saves without overriding explicit `0`). Updated `src/app/read/[slug]/[chapter]/page.tsx` with `READER_HEADER_OFFSET = 56`, `measureViewportAnchor()`, `scrollToPageWithRatio()` (`behavior: 'auto'`), `ResizeObserver` on the pages container + `onImageSettled` + retries (immediately disconnected on user scroll/touch/pointerdown/scroll-keys), 600ms debounced scroll saves + immediate `pagehide`/`visibilitychange(hidden)` flush, support for resuming mid-Page-1 (`targetRatio > 0.02`), and `offsetRatio: 0` reset in `"Start from Page 1"`. Zero changes to `touch-auto`, `gap-0`, `.protected-page-img`, `onContextMenu`/`onDragStart`, `/api/**`, or `firestore.rules`.
- **2026-12-27 (Round 25 — Sprint 3: PWA Speed, Free-Tier Optimization & Reader Polish):**
  - **PWA (`public/sw.js`):** Bumped `CACHE_NAME` to `mangabd-v4` with separate bounded `mangabd-media-v4` cache (`MAX_MEDIA_CACHE_ENTRIES = 150` FIFO trim), added `.webp`/`.avif` regex support and `/api/image/` caching (strictly `status === 200` + `image/*`, bypassing cache on `?retry=`), and cleaned obsolete caches on `activate`.
  - **Free-Tier Optimizations:** Replaced sequential N+1 bookmark reads in `src/app/api/telegram/broadcast/route.ts` with chunked `Promise.all` (`BOOKMARK_CHECK_BATCH_SIZE = 25`); added `Cache-Control: public, s-maxage=30, stale-while-revalidate=60` (unauthenticated) / `private, no-store` (Bearer auth) + `Vary: Authorization` in `src/app/api/comments/route.ts`; upgraded `getStats()` in `src/lib/firestore.ts` to parallel `getCountFromServer()` aggregations + `limit(5)` recent query; paused `TelegramConnectCard.tsx` polling while `document.hidden`; added 200-entry LRU/TTL eviction to `src/app/api/manga/{search,detail,slug}/route.ts`.
  - **Reader Polish (`src/app/read/[slug]/[chapter]/page.tsx`):** Reserved `aspect-ratio` during loading when `page.width`/`page.height` exist (plus intrinsic `width`/`height` attrs on `<img>`) to prevent CLS scroll jumps, and added desktop `←`/`→` keyboard shortcuts for Prev/Next chapter (disabled inside inputs/textareas/selects/contentEditable/dialogs or with modifier keys). All locked invariants (`firestore.rules`, `firebase-applet-config.json`, `ChapterManager.tsx`, `touch-auto`, `gap-0`, `.protected-page-img`, `lastPageOffsetRatio`) preserved untouched.
- **2026-12-27 (Round 26 — Official Logo & PWA Icon Suite):** Processed `public/assets/aistudio/1798397236418_b52a05b8.png` with `#07070A` bottom-right corner cleanup and seamless studio gradient via `sharp`, generating `public/brand/{mangabd-mark.png,icon-192x192.png,icon-512x512.png,icon-512x512-maskable.png,apple-touch-icon.png,favicon-32x32.png}`, matching `public/icons/*` (all sizes `72`–`512` + `192`/`512` `maskable`), `public/favicon-32x32.png`, `public/favicon.ico`, and refreshed `public/brand/mangabd-mark.svg` + `src/app/icon.svg`. Updated `BrandLogo.tsx` (`rounded-[22%]`, `ring-1 ring-black/10 dark:ring-white/15`), `public/manifest.json` (`#07070A` / `#E11D48`, separated `any` and `maskable` entries), `src/app/layout.tsx` (favicon `32×32`, `favicon.ico`, `192×192`, `apple-touch-icon`), and bumped `public/sw.js` to `mangabd-v5` / `mangabd-media-v5`. Zero changes to API routes, reader, or `firestore.rules`.
- **2026-12-27 (Round 27 — Official Social Links Defaults):** Updated `SITE_CONFIG.social` defaults in `src/lib/config.ts` to `https://www.facebook.com/share/1G4XemYRX8/` (`NEXT_PUBLIC_FACEBOOK_URL` override) and `https://t.me/manga_bd` (`NEXT_PUBLIC_TELEGRAM_URL` override). Fixed 4 demo `readLink` entries in `src/lib/demo-catalog.ts` from `https://t.me/mangabd` to `https://t.me/manga_bd`. Audited `Footer.tsx`, `MobileMenu.tsx`, `HomeContent.tsx`, `NotificationBell.tsx`, `ShareButtons.tsx`, and `WelcomeSection.tsx` — all already reference `SITE_CONFIG.social.*` with `target="_blank" rel="noopener noreferrer"` and zero `#` placeholders.
