# Landing film v2: plan of record (approved by owner 2026-12-23)

Source of truth for the landing film. Change this file first, then the code.
Edit and motion grammar comes from the owner's samples: `REFERENCE.md`.
This is an original ExportOps film; copy no reference content.

## Output
- Composition `LandingFilm`: 1920×1080, **60 fps**, ~32 s. Music only: no voice-over, no subtitles, no caption track.
- Rendered to `web/public/videos/exportops-intro.mp4` (H.264 + AAC, ≤ 10 MB). Poster from the outro → `web/public/images/hero-poster.jpg`.
- The old `ExportOpsIntro` composition stays in the repo untouched (fallback).
- Scripts: `npm run render:landing`, `npm run poster:landing`, `npm run studio`.

## Music (chosen by owner 2026-12-23)
- **Track A: "Hazy After Hours" by Alejandro Magaña (A. M.), Mixkit #132**, https://assets.mixkit.co/music/132/132.mp3 , Mixkit Stock Music Free License (commercial use in video allowed, no attribution required). Stored as `public/landing-music.mp3`.
- Measured: **121 BPM** (beat 0.4959 s); soft intro, drop at **15.394 s** in the track.
- Sync: `MUSIC_OFFSET_SEC = 9.444` puts film beat 1 on a track beat and the drop on film beat 13 (start of S3 Reads, ~5.95 s).
- Other shortlisted Mixkit tracks (previews in `music-candidates/`, gitignored): B Minimal Emotion #160 (~129 BPM, start 16 s), C Tech House Vibes #130 (~123, start 4 s), D Odd Beats 01 #722 (~117, start 10 s), E Brainiac #167 (~117, start 12 s).

## Music sync rules
- Track file: `public/landing-music.mp3` (or `.wav`), set in `src/landing/timeline.ts` → `MUSIC_FILE`.
- Until it arrives, the temp track is `public/music.wav` (120 BPM), trimmed to the film's length with a 1-beat fade-out.
- **Re-sync to a new track = edit only `timeline.ts`:** `BPM`, `MUSIC_OFFSET_SEC` (time of the first downbeat), and if needed `SCENES[].beats`. Every animation is written in beats relative to its scene, so nothing else changes.

## Timeline (120 BPM default → 1 beat = 0.5 s = 30 frames)
| # | Scene file | Beats | Default time | Content |
|---|---|---|---|---|
| 1 | `S1Logo.tsx` | 6 | 0–3 s | Green dot appears on beat 1, grows into the real BrandLogo mark (hexagon/check tile from `src/components/BrandMark.tsx`); "Export**Ops**" letters blur-in left→right (~2 frames per letter) |
| 2 | `S2Kinetic.tsx` | 6 | 3–6 s | One continuous shot: "Five" → five mini paper docs (Invoice, Packing List, Letter of Credit, Bill of Lading, UD with a Bangla line; colour strip, faux lines, mono value) drop in on half-beats 0.75–2.75 with tilt + no-bounce spring → "*documents.*" (serif italic, brand) at 3.25 → docs gather into a centred stack at 4.1 → top card becomes a green tile that grows to full frame (4.6–4.8) → "**One answer.**" in canvas colour, held to beat 6 for S3's green handoff. Beat marks are constants at the top of the file. |
| 3 | `S3Reads.tsx` | 8 | 6–10 s | Floating upload bar; cursor drags `CI-2026-0412.pdf` on and clicks; the word "English" letter-morphs into "বাংলা"; a **real commercial invoice** opens (`kit/InvoicePaper.tsx`: letterhead with Bangla seller name, buyer + L/C block, line items with HS codes 6105.10/6109.10, 4,000×9.00 + 2,000×8.00 = 6,000 PCS / USD 52,000.00, signature) beside an **Extracted · Review** panel. From beat 4, one field per half-beat gets a numbered outline on the paper and fills its matching panel row as DRAFT (Seller, L/C No., HS code, Total qty, Amount). Beat 7: a second cursor clicks "Confirm all" → rows flip to ✓ OK, chip "5 / 5 CONFIRMED". Kicker "AI reads · drafts until you confirm". Field list + beats are constants at the top of the file. |
| 4 | `S4Mismatch.tsx` | 10 | 10–15 s | Invoice card `6,000 PCS` and Packing List card `5,940 PCS` side by side; a connector line draws between them, red slice-glitch on the beat, chip "R13 · −60 PCS" pins; below, LC utilisation bar counts USD 0 → 130,000.00 crossing a dashed "+5% max USD 126,000.00" line, bar turns red, chip "R03" pins |
| 5 | `S5Rules.tsx` | 10 | 15–20 s | Continuous morph (no cut): the two chips fly into a 7×4 grid R01–R28; chips flip to pass two per beat; R03 and R13 red; cursor clicks "Fix"; 5,940 odometer-rolls to 6,000 and an "LC amended · cap USD 136,500.00" chip lands; reds flip green; badge "All 28 rules pass" |
| 6 | `S6Ledger.tsx` | 10 | 20–25 s | Grid shrinks up into three balance bars that fill on beats: LC `USD 130,000.00 / 136,500.00` (95%), UD `19,200 / 30,000 PCS` (64%), Bond `42.0 / 100.0 MT` (42%); then a "Generate bank pack" button morphs into an A4 Bank Submission Pack card that assembles (header, checklist rows tick) |
| 7 | `S7Numbers.tsx` | 4 | 25–27 s | Odometer digits roll and land on beats: **28** rules · **5** documents · **2** languages. Only these true numbers. |
| 8 | `S8Strobe.tsx` | 2 | 27–28 s | Recap strobe: 2–4-frame flashes of frames re-rendered from scenes 1–7 (call the scene components at a fixed local frame; no screenshots) |
| 9 | `S9Outro.tsx` | 8 | 28–32 s | Frame inverts once, radial speed lines around a drawing circle, logo settles with a glint, "Catch LC errors" (Bricolage) / "*before the bank does.*" (serif italic, brand), pill "Start 30-day free pilot", small `Built for Bangladesh RMG exporters`; hold, fade with music |

Total 64 beats = 32 s at 120 BPM.

## Look
- Canvas `#0c1814` (near-black green-charcoal), surfaces `#10261D` / `#0F1D18`, borders `#1A2A24` / `#2C5A45`, text `#FFFFFF` / `#B8C7BF`, brand `#41B784` (the one accent), sage `#D2E3AA`, error `#F87171`, warn `#FBBF24`. From `src/theme.ts`.
- Type voices: Bricolage Grotesque bold (headlines), Instrument Serif italic (one accent word), JetBrains Mono tabular (numbers, codes, kickers), Noto Sans Bengali for Bangla. All self-hosted via `@fontsource`.
- UI is the hero and is always alive: cursor, typing, fills, checks, odometers. All UI is HTML/React drawn in the film; **no screenshots**.
- Motion: ease-out `cubic-bezier(.22,1,.36,1)` and springs without bounce; entrances 8–16 frames at 60 fps; depth blur on off-focus elements; motion blur on fast moves (use `@remotion/motion-blur` if helpful); morph between layouts instead of cutting; hard cuts only in S2 and S8.
- Banned: neon glows, blur blobs, gradient text, sparkles, fake logos/testimonials/user counts, invented accuracy claims.

## Code layout
- `src/landing/timeline.ts`: `FPS = 60`, `BPM`, `MUSIC_FILE`, `MUSIC_OFFSET_SEC`, `SCENES` (id + beats), derived `sceneStart(id)`, `TOTAL_FRAMES`, helper `b(n)` = frames for n beats (fractional allowed).
- `src/landing/LandingFilm.tsx`: one `<Audio>` + a `<Sequence>` per scene from `timeline.ts`.
- `src/landing/kit/`: shared primitives (Cursor, Chip, DocCard, Odometer, BlurInText, LetterMorph, GlitchSlice, DrawLine, Bar, BrandLockup).
- `src/landing/scenes/S1Logo.tsx` … `S9Outro.tsx`: each takes no props and reads `useCurrentFrame()` relative to its Sequence.
- Register `LandingFilm` in `src/Root.tsx` next to `ExportOpsIntro`.

## Changing things later
- One scene: edit only that scene file (and its `beats` in `timeline.ts` if its length changes).
- New music: `timeline.ts` only (see Music).
- Copy or numbers: they live as constants at the top of each scene file.
- Re-render: `npm run render:landing && npm run poster:landing`.
