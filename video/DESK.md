# Desk loop video — plan of record (v2)

Booth/desk screen at the hackathon (DIU Ashulia, 25–26 Dec 2026). Visitors walk past,
so it must read **with sound off from 2–3 m away**, feel calm (not a trailer), and loop with no seam.

v1 feedback from the owner: too fast, and the bottom caption band looked like TV subtitles.

## Output
- Composition `DeskLoop`, 1920×1080, **30 fps**, no audio.
- `npm run render:desk` writes `out/exportops-desk-loop.mp4` (gitignored; copy it to the booth laptop).
- Length is about 74 s: the sum of `DESK_CHAPTERS` in `src/desk/timeline.ts`.

## Pacing: half speed for free
Landing scenes are frame-based for 60 fps (`b()`, and `smoothSpring` uses the FPS constant).
Played frame-for-frame inside a 30 fps composition, they run at exactly **half speed**, and every
frame is still unique, so motion stays smooth. The desk's own text animations are timed in
30 fps frames (`DESK_FPS`). After it plays, a scene's last frame is held with `<Freeze>` for `holdSec`.

## Layout: editorial split (no subtitle band)
Style borrowed from the owner's samples S5 (calm continuous shot) and S6 (sans + serif italic in one line).
- **Left column**, x 120 → 640, vertically centred:
  - mono kicker `02 — Extraction` (sage, 22 px, tracking .12em)
  - title in Bricolage 800, 92 px, line-height 1.0, tracking −.035em; the accent words are in
    Instrument Serif italic 400, brand green (`AI *reads.*`)
  - Bangla line, Noto Sans Bengali 600, 36 px, `textSecondary`, line-height 1.5
  - bottom of the column: a progress rail of 5 short bars (active one brand and filling over the chapter)
- **Right stage**: the landing scene at scale 0.62 (1190×670) in a rounded 28 px frame, right-aligned
  with a 100 px margin, vertically centred, 1.5 px `COLORS.border` border, soft shadow. No other chrome.
- **Chapter change** (one continuous shot, no cut), over 18 frames:
  - Text: the old title gets a brand "text-selection" highlight sweep (S6), then blurs up and out; the
    new kicker, then the title word by word, then the Bangla blur in, staggered 4 frames.
  - Stage: the old scene's held frame scales to 0.97 and blurs out while the new scene fades/scales in
    from 1.02. Both overlap for 12 frames.
- Intro and outro are full-frame (no split).

## Chapters
| # | Scene | Hold | Kicker | Title (accent in *italics*) | বাংলা |
|---|---|---|---|---|---|
| intro | title card | 5 s | ExportOps | AI reads. Rules judge. *You decide.* | এআই পড়ে। রুল যাচাই করে। সিদ্ধান্ত আপনার। |
| 1 | S2Kinetic | 2 s | 01 — The problem | Five documents. *One answer.* | ৫টি ডকুমেন্ট, একটিই উত্তর। |
| 2 | S3Reads | 2.5 s | 02 — Extraction | AI *reads.* | ইংরেজি ও বাংলা — প্রতিটি ফিল্ড আপনি নিশ্চিত করেন। |
| 3 | S4Mismatch | 2.5 s | 03 — Cross-check | Rules *judge.* | ব্যাংকের আগেই অমিল ধরা পড়ে। |
| 4 | S5Rules | 2.5 s | 04 — Fix | Fix once. *Re-check all 28.* | একবার ঠিক করুন, ২৮টি রুল আবার যাচাই হয়। |
| 5 | S6Ledger | 2.5 s | 05 — Balances | LC, UD, bond. *Always current.* | এলসি, ইউডি ও বন্ড ব্যালেন্স সবসময় হালনাগাদ। এক ক্লিকে ব্যাংক প্যাক। |
| outro | S9Outro | 4 s | — | (the scene itself) + pill "Ask us for a live demo — right here." / "লাইভ ডেমো দেখতে আমাদের বলুন — এখানেই।" | |

- The intro title builds word by word (one word every 10 frames), the accent "*You decide.*" lands
  last with a DrawLine underline, and the line holds. Then the intro morphs into chapter 1: the text
  scales down and slides into the left column while the stage frame grows in from the right.
- S9Outro starts at frame 6 to skip its white inversion flash. Fade to canvas over the last 20 frames.
  Frame 0 and the last frame are plain canvas `#0c1814`.
- Copy rules: only true claims (no accuracy %, no user counts, no logos). Bangla follows
  `docs/BN_GLOSSARY.md`. Every string lives in `DESK_CHAPTERS`.

## v3: richer intro + text animation (owner: "details animation, text animation, intro e aro kichu")
### Intro (about 10 s at 30 fps, replaces the 5 s title card)
1. **0–1.6 s, typewriter.** Mono 34 px, sage, centred: `> 5 documents · 28 rules · 2 languages` types
   about 2 chars per frame with a blinking block cursor. Numbers use `tabular-nums`. Then the line
   compresses up (scaleY→0, blur) and leaves.
2. **1.6–4.0 s, document roll-call.** One word per 14 frames, Bricolage 800, 150 px, centred:
   `Invoice.` `Packing List.` `LC.` `B/L.` `UD.` Each word enters with a vertical mask slide from
   below (inside an overflow-hidden line box, translateY 100%→0). The previous word exits upward
   the same way, so it reads like a slot machine. `UD.` carries a small Bangla tag `ইউডি` beside it
   (FONTS.bengali 44 px, brand). On the last word, all five appear at once as a small mono row
   `INVOICE · PL · LC · B/L · UD`, then collapse to a single dot at the centre (scale→0, 12 frames).
3. **4.0–5.6 s, logo from a dot.** The dot grows into BrandTile (120 px) with a ring stroke drawing
   around it (SVG circle, strokeDashoffset). Then the wordmark `Export` + `Ops` (brand) blur-in per
   letter, 2 frames apart. One soft glint sweeps across the tile.
4. **5.6–8.6 s, principle.** The logo shrinks up into the kicker position (continuous). The line
   builds with a per-letter rise from the baseline (overflow-hidden mask, 1-frame stagger, ease-out):
   `AI reads.` → `Rules judge.`. Then `You decide.` in serif italic brand: a brand
   **selection-highlight box** sweeps left→right behind it (S6 sample), the text turns canvas-coloured
   on top, the box retracts, the text returns to brand, and a DrawLine underline draws. The Bangla line
   blurs in word by word.
5. **8.6–10 s:** morph into chapter 1 (as in v2).

### Chapter text (ChapterText.tsx)
- Kicker types on (typewriter, block cursor that blinks twice, then hides).
- Title: per-letter rise from the baseline inside overflow-hidden line masks (1-frame stagger);
  accent words follow 6 frames later with a brief selection-highlight sweep.
- Bangla: word-by-word blur-in (Bangla is never split per letter, which would break conjuncts).
- During the hold, something keeps moving: the active progress bar fills continuously, and a thin
  brand caret blinks after the last title word.
- Exit: as v2 (selection sweep, then blur up).

## How to change later
- Copy, order, hold times: `src/desk/timeline.ts`.
- A scene's look: edit the landing scene. Both films pick it up. Re-render both.
- Text column look: `src/desk/ChapterText.tsx`. Stage frame: `src/desk/Stage.tsx`.
