# Demo Day Runbook — DIU Ashulia, 25–26 Dec 2026

The 2-minute live demo from `HACKATHON_PROJECT_BRIEF.md` §3, how to check it beforehand, and what to do if something fails on stage.

## 1. The script (matches `web/e2e/pitch.spec.ts`)

| # | Screen | Say | Show |
|---|---|---|---|
| 1 | `/dashboard` | "What is at risk this week?" | SAMPLE-SHIP-002 at risk; the review queue |
| 2 | LCs & Bonds → LC-2026-0457 | "Every LC's balance, tolerance and expiry in one place." | Balance bar over tolerance, days left |
| 3 | Shipment → Findings | "AI reads, rules judge." | R13: invoice 6000 PCS vs packing list 5940 PCS, side by side; R03 over LC tolerance |
| 4 | Draft notice | "One click writes the amendment request." | Email and WhatsApp drafts |
| 5 | Documents → Review | "Nothing is final until a person confirms it." | Scan beside the fields, "Next to check" |
| 6 | Mark resolved ×2 | "Fix, and the errors clear." | Error count drops to 0 |
| 7 | Bank pack (PDF) | "Ready for the bank." | A4 pack with checks R01–R28 |

## 2. Two ways to run it

- **Live data (preferred).** Use a prepared company on `exportops-extokened.vercel.app` with the sample LC, invoice and packing list already uploaded and confirmed. This exercises the real OCR worker and rule engine.
- **Demo sandbox (fallback, no worker or database needed).** Sign in with the demo account. Each sign-in gets a private, clean sandbox, and signing out discards it.
  - Needs `ENABLE_DEMO_LOGIN=true` on the deployment that serves the demo. Use a separate preview deployment rather than production, so production keeps demo login off.

## 3. Checks

**The day before:**
```bash
cd web
# Against the deployment you will present from (demo sandbox):
PLAYWRIGHT_BASE_URL=https://<demo-deployment> npx playwright test e2e/pitch.spec.ts --trace off
# Health of the live stack:
curl -s https://exportops-extokened.vercel.app/api/health
```
- Run `cd web && npx tsx ../scripts/preflight.ts`. Every line should read OK.
- The Azure worker must stay in `koreacentral`, because Gemini blocks Hong Kong (`eastasia`).

**One hour before:**
- Open both the live company and the demo sandbox in separate browser profiles. Zoom the browser to 110–125% so the room can read it.
- Have the backup video on the laptop (not streamed).
- Use a phone hotspot as the second network.

## 4. If something fails on stage

| Symptom | Action |
|---|---|
| Upload stuck on "Reading" | Say "extraction runs in the background", and switch to the pre-confirmed shipment. |
| Live site slow or down | Switch to the demo sandbox profile. It needs no worker or database. |
| No network at all | Play the backup video from disk. |
| Wrong state in the sandbox | Click **Exit demo**, then sign in again for a clean sandbox. |
