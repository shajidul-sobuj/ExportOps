ExportOps bake-off: 20 synthetic documents
All parties, numbers and dates are fictional. Safe to use on free-tier AI keys.

docs/   the 20 files to run (named by Doc ID, which the runner needs)
truth/  the correct values as JSON (one file per document, plus _all.json). The workbook's Truth column is already filled from these.

Run:  python bakeoff_runner.py --docs ./docs --ocr tesseract --workbook ExportOps_Extraction_Bakeoff_Prefilled.xlsx

Mix (matches the Docs sheet)
  Clean PDF (text layer):      INV-01 INV-02 PL-01 PL-02 LC-01 LC-02
  Scan (image-only PDF):       INV-03 PL-03 LC-03
  Phone photo (JPG, skewed):   INV-04 INV-07 PL-04 PL-07 LC-04
  Bangla/stamp/handwriting:    INV-05(photo) INV-06(scan) PL-05(photo) PL-06(scan) LC-05(photo) LC-06(scan)

Things deliberately included
  - Dates printed in different styles (24 Nov 2026, 04/12/2026, 30-Nov-2026, 05.12.2026, SWIFT 261020). Truth is ISO.
  - LC amounts in SWIFT style (USD120000,00) and normal style; units in PCS and DOZ; EUR, GBP and USD.
  - INV-02 does not print an LC number. INV-07 has no LC (T/T payment). INV-04 has a different consignee.
  - PL-02 shows 5,940 pcs while INV-02 shows 6,000 pcs (the demo mismatch). INV-01/PL-01 agree.
  - Bengali: bilingual seller and beneficiary names (INV-05, INV-06, PL-05, PL-06, LC-06), Bengali digits next to quantities,
    Bengali stamps (red/blue), simulated handwriting in Bengali and English (INV-06, PL-06, LC-05, LC-06).
  - Handwriting is simulated with fonts, so real handwriting will be harder. Add one or two real samples later.

Linked sets (useful for the rule engine and the demo): LC-01 (LC-2026-0457) with INV-01, INV-02 and INV-06; INV-03 with LC-03; INV-04 with LC-02; INV-05 with LC-04.
