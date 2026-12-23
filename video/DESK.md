# Desk loop video — plan of record

Booth/desk screen at the hackathon (DIU Ashulia, 25–26 Dec 2026). Visitors walk past,
so it must read **with sound off from 2–3 m away**, and loop with no visible seam.

## Output
- Composition `DeskLoop`, 1920×1080, 60 fps, **no audio**.
- `npm run render:desk` writes `out/exportops-desk-loop.mp4` (gitignored; copy it to the booth laptop).
- Length is about 44 s (4.6 MB): the sum of `DESK_CHAPTERS` in `src/desk/timeline.ts`.

## Approach: reuse, don't rebuild
- Every chapter plays a landing-film scene component (`src/landing/scenes/*`) as it is.
  The film's timing comes from `b()`, and with no music the tempo doesn't matter.
- After it plays, the scene's last frame is held with `<Freeze>` for `holdSec`, so a
  visitor who looks up late still sees the result.
- The scene renders in a stage scaled to 0.82 (1574×886) at the top. The bottom 170 px is a
  caption band: a step tag `1 / 5`, an English line (Bricolage 52 px, 700) and a Bangla line
  (Noto Sans Bengali 38 px, 600, brand), both blur-in on chapter start.
- S7 Numbers and S8 Strobe are skipped. Flashing frames are wrong on a public loop.
- Seamless loop: frame 0 and the last frame are both plain canvas `#0c1814`. The intro fades in
  from canvas, and the outro fades to canvas over the last 0.75 s.

## Chapters
| # | Scene | Hold | English | বাংলা |
|---|---|---|---|---|
| intro | title card | 4.5 s total | AI control tower for export documents | রপ্তানি ডকুমেন্টের এআই কন্ট্রোল টাওয়ার |
| 1 | S2Kinetic | 1.5 s | Five documents. One mismatch can hold your LC payment. | ৫টি ডকুমেন্ট। একটি অমিলেই আটকে যেতে পারে এলসি পেমেন্ট। |
| 2 | S3Reads | 2.5 s | AI reads English and Bangla. You confirm every field. | এআই পড়ে ইংরেজি ও বাংলা। প্রতিটি ফিল্ড আপনি নিশ্চিত করেন। |
| 3 | S4Mismatch | 2.5 s | Cross-document rules catch mismatches before the bank does. | ব্যাংকের আগেই ডকুমেন্টের অমিল ধরে ফেলে রুল ইঞ্জিন। |
| 4 | S5Rules | 2.5 s | 28 rules re-check everything after each fix. | প্রতিটি সংশোধনের পর ২৮টি রুল আবার সব যাচাই করে। |
| 5 | S6Ledger | 2.5 s | LC, UD and bond balances tracked. Bank Pack in one click. | এলসি, ইউডি ও বন্ড ব্যালেন্স ট্র্যাক হয়। এক ক্লিকে ব্যাংক প্যাক। |
| outro | S9Outro | 3 s | Ask us for a live demo — right here. | লাইভ ডেমো দেখতে আমাদের বলুন — এখানেই। |

The outro shows full-frame S9 with no caption band. The ask sits as a pill under its lockup.

Copy rules: only true claims (no accuracy %, no user counts, no logos). Bangla follows `docs/BN_GLOSSARY.md`.
Every string lives in `DESK_CHAPTERS` so copy changes never touch layout code.

## How to change later
- Copy, order or hold times: edit `src/desk/timeline.ts`.
- A scene's look: edit the landing scene. Both films pick it up. Re-render both.
- Caption look: `src/desk/CaptionBand.tsx`.
