# ExportOps intro film — spec

Standalone Remotion project in `video/` (own package.json; never imported by `web/`).
Output: `web/public/videos/exportops-intro.mp4` (1920×1080, 30fps, H.264 + AAC, ≤ 8 MB),
poster `web/public/images/hero-poster.jpg` (frame from the CTA scene, 1920×1080, ≤ 250 KB),
captions `web/public/videos/exportops-intro.vtt` (rewrite to match the new scenes; keep WEBVTT format).

## Tooling
- `npm i remotion @remotion/cli @remotion/renderer` + `@fontsource-variable/bricolage-grotesque`,
  `@fontsource/instrument-serif`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`,
  `@fontsource-variable/noto-sans-bengali`. No Google Fonts / network fonts.
- No system ffmpeg. Remotion's compositor ships its own; use it.
- Browser: `browserExecutable: /home/anti/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
  (set in `remotion.config.ts` via `Config.setBrowserExecutable`). Do not download Chrome.
- `npm run render` renders the final mp4 to the path above; `npm run music` regenerates the track.

## Music (beat sync)
- `scripts/make-music.mjs`: pure Node, writes `public/music.wav` (44.1 kHz, 16-bit, stereo).
  120 BPM, 4/4, 24 bars = 48 s. Original procedural track: kick on 1&3, clap/snare 2&4,
  closed hats 8ths, sub bass following Am–F–C–G, soft pad; intro 2 bars filtered, a riser into
  bar 9 (the "rules" drop), break at bar 17, outro fade last bar. Calm institutional, not EDM.
- `src/beats.ts`: export BPM=120, FPS=30, FRAMES_PER_BEAT=15, `beat(n)` → frame. Every cut,
  pop-in and counter tick lands on a beat frame. Total 1440 frames.

## Look (match the landing page)
- Canvas `#0c1814`, surfaces `#10261D`/`#0F1D18`, borders `#1A2A24`/`#2C5A45`, text `#FFFFFF`
  / `#B8C7BF`, brand `#41B784`, sage `#D2E3AA`, error `#F87171`, warn `#FBBF24`.
- Headlines Bricolage Grotesque bold, accent lines Instrument Serif italic in brand green,
  numbers/codes JetBrains Mono with tabular-nums, Bengali in Noto Sans Bengali.
- Motion: spring/ease-out (cubic-bezier .22,1,.36,1), 8–14 frame entrances, subtle y-offset
  and opacity; cuts on beats. NO neon glows, blur blobs, gradients-on-text, sparkles,
  fake logos/testimonials, or invented accuracy numbers.

## Scenes (beats at 120 BPM; 1 bar = 4 beats = 60 frames)
1. Bars 1–2 (0–4 s) — Logo tile (green rounded square + check) scales in on beat 1, "ExportOps"
   wordmark types in; line "AI reads. Rules judge." on beat 5.
2. Bars 3–5 (4–10 s) — Problem: five document cards (Commercial Invoice, Packing List,
   Letter of Credit, Bill of Lading, UD) drop in one per beat. Caption:
   "One wrong figure. One bank discrepancy. Weeks of delayed payment."
3. Bars 6–8 (10–16 s) — AI reads: an invoice card; fields highlight one per beat —
   Seller `স্যাম্পল গার্মেন্টস লিমিটেড`, Invoice amount `USD 52,000.00`, Quantity `6,000 PCS`,
   Packing List qty `5,940 PCS`. Label "English + বাংলা, read line by line. Drafts until you confirm."
4. Bars 9–13 (16–26 s) — Rules judge (drop on bar 9): 28 chips R01…R28 in a 7×4 grid light up
   green 2 per beat; R13 and R03 turn red. Two issue cards slide in:
   R13 "Invoice vs Packing List quantity mismatch — 6,000 vs 5,940 (−60)",
   R03 "LC utilisation exceeds +5% tolerance — USD 130,000.00 vs max USD 126,000.00".
5. Bars 14–16 (26–32 s) — Fix: 5,940 counts up to 6,000 on beats, red chips flip green,
   badge "All 28 rules pass".
6. Bars 17–20 (32–40 s) — Ledger (break): three balance bars LC / UD / Bond fill on beats with
   mono values; line "LC, UD and bond balances update themselves."
7. Bars 21–24 (40–48 s) — CTA: "Catch LC errors" (Bricolage) / "before the bank does." (Instrument
   Serif italic, brand), button "Start 30-day free pilot", small "Built for Bangladesh RMG exporters".
   Hold, fade with music.

## Done when
- `npx tsc --noEmit` passes in `video/`; `npm run render` produces the mp4 with audio.
- `video/node_modules`, `video/out` gitignored; `public/music.wav` committed is fine if ≤ 10 MB.
- Do not modify anything in `web/` except the three output files above.
