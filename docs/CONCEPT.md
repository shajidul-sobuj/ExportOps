# ExportOps — Concept Note

**Version 1.0 · 29 Nov 2026 · Team Extokened · Ship date: 13 Dec 2026 · Showcase: International AI Builders Congress, DIU Ashulia, 25–26 Dec 2026**

> How to read this: this note says **what** ExportOps is and **why**. The companion document, *ExportOps — Implementation Note*, says **how** to build it. Anything written as **[FILL: …]** is a value only the team can supply (keys, names, final prices). Everything else is decided.

---

## 1. One-liner

ExportOps is an AI control tower for garment exporters in Bangladesh. It reads shipping documents (English and Bengali), catches errors between them before a shipment is stuck, and tracks LC, UD and bond deadlines and balances so nothing expires unnoticed.

## 2. The problem

A garment shipment is a bundle of documents that must agree with each other and with the buyer's letter of credit (LC): commercial invoice, packing list, bill of lading, certificate of origin, utilization declaration (UD), and others. One mismatch in a name, amount, quantity, date or port can mean a bank refusing the documents, delayed payment, a missed shipment window, or air-freight costs to recover time.

Today, small and mid-size exporters typically manage this with Excel sheets, WhatsApp messages, paper files and the memory of one or two experienced staff. Three pains follow:

1. **Document errors are found late**, usually at the bank or the port, when fixing them is slow and costly.
2. **Deadlines are tracked by hand**: LC expiry, latest shipment date, presentation period, UD and bond validity.
3. **Bonded and LC balances are tracked by hand**: how much of an LC or a UD has been used, and how much is left.

[FILL: add 2–3 cited figures or facts from your desk research (RMG share of Bangladesh exports, typical discrepancy or rejection causes, cost of delays). Cite the source name and year. Do not invent numbers.]

## 3. Who it is for

**Primary customer:** small and mid-size ready-made-garment (RMG) exporters in Bangladesh that ship regularly against LCs and have a small export/documentation team.

**Users inside a customer company**

- **Export / documentation officer** (daily user): uploads documents, fixes discrepancies, prepares the bank submission.
- **Merchandiser / shipping manager**: wants to know which shipments are at risk and what is blocking them.
- **Owner / finance head** (buyer of the product): wants fewer rejections, no missed deadlines, a clear view of LC and bond balances.

**Later customers:** C&F and forwarding agents (they handle documents for many exporters), buying houses, and exporters in other garment countries.

## 4. What ExportOps does (v1 scope)

v1 is the first real, shippable release. It does four things well rather than ten things halfway.

### 4.1 Shipment workspace

One record per shipment: reference, buyer, PO numbers, linked LC, ports, planned ship date, status, and the documents attached to it, with a checklist of what is required and what is missing.

### 4.2 ExportDesk — AI document reading

- Upload a **commercial invoice, packing list or LC** as PDF, scan or phone photo.
- The system runs **OCR and an AI model** and fills a structured form: numbers, dates, parties, quantities, weights, ports, line items, LC terms and so on.
- Works in **English and Bengali** (Bangla script on stamps, party names, notes).
- A human **reviews and confirms** every document. The review screen shows the original page beside the form, and clicking a field highlights where it came from on the page where possible.
- Nothing is treated as true until a person confirms it.

### 4.3 Discrepancy engine (rules, not guesses)

Once documents are confirmed, a deterministic rule engine compares them against each other and against the LC. Examples:

- Invoice amount above the LC amount plus tolerance, or cumulative use above the LC balance.
- Invoice date after LC expiry or after the latest shipment date.
- Beneficiary or applicant on the LC does not match seller or buyer on the invoice.
- Invoice number, quantity or PO numbers differ between invoice and packing list.
- Line items do not add up to the invoice total; carton lines do not add up to packing totals; gross weight below net weight.
- A document the LC requires has not been uploaded.

Each finding says what is wrong, shows both values side by side, and has a severity (error, warning, info) and a status (open, acknowledged, resolved).

### 4.3.1 Why rules and not AI for the checks

The AI reads; the rules judge. Rules are predictable, explainable to a banker, and testable. This split is a core design choice and a Responsible-AI point.

### 4.4 BondIQ — LC and bond tracker

- **LC tracker:** each LC read from an uploaded LC document, with amount, tolerance, expiry, latest shipment date, presentation period, required documents, and the **balance left** after the invoices linked to it.
- **Bond / UD register:** manually entered records (UD, back-to-back LC, bond licence) with allowed quantity, used quantity, expiry, and utilization entries linked to shipments. (Reading UDs automatically is post-v1.)
- **Balance and expiry warnings** before something runs out.

### 4.5 Control tower dashboard and alerts

One screen answering: *what is at risk this week?* It shows shipments with open errors, LCs and bonds expiring soon, shipments missing required documents, and recent activity. Email alerts (and in-app notifications) go out ahead of deadlines.

### 4.6 Team and audit trail

Company accounts with owner, admin and member roles, invitations by email, and an **audit log** of who confirmed what and what the AI originally suggested.

## 5. What v1 does not do (on purpose)

- No automatic UD or bill-of-lading reading (manual register for UD in v1).
- No integrations with ERP, banks, customs or e-filing systems.
- No WhatsApp alerts (email and in-app only).
- No online payment gateway (manual invoicing and bank/bKash transfer for v1).
- No buyer portal, no mobile native app (the web app works on phones).
- Interface is in English; **Bengali data displays and is processed correctly**. A Bengali interface is the first post-v1 item.

Each item is a roadmap line in section 14, not a gap in the story.

## 6. A day in the life (the demo story)

1. Rafiq, an export officer, signs up and creates his company. He uploads the buyer's LC (a phone photo of a printed copy).
2. ExportOps extracts the LC terms. Rafiq checks the highlighted fields, corrects one date, and confirms. The LC appears in BondIQ with its balance and expiry countdown.
3. He creates a shipment for PO 4471, links it to the LC, and uploads the invoice and packing list.
4. ExportOps reads both. The invoice says 6,000 pcs; the packing list says 5,940 pcs, and the invoice amount pushes the LC balance past its tolerance. The discrepancy panel shows **two errors and one warning**, each with both values side by side.
5. Rafiq fixes the packing list, re-uploads, and the errors clear. The shipment turns "ready to ship".
6. A week later, an email tells the owner that the LC's latest shipment date is in 5 days and 2 shipments are not yet ready. The dashboard shows the same.

The value is visible in under ten minutes of first use. This is the activation moment the product is built around.

## 7. AI approach and Responsible AI

- **Model:** Google Gemini API for reading; OCR for text and positions. Three pipelines were designed and are compared in a bake-off on our own documents: (P1) the model reads the file directly, (P2) OCR text then model, (P3) OCR text plus page images to the model. The winner is chosen on critical-field accuracy. **[FILL: bake-off winner and date]**
- **Human in the loop:** AI output is a suggestion. A person confirms every document.
- **No guessing:** the model is instructed to return null and a warning rather than invent a value.
- **Traceability:** every extraction stores the model, pipeline, raw output, OCR text and the human-confirmed version.
- **Privacy:** customer documents contain buyer names, prices and bank details. Real customer data only goes through a paid, no-training API tier, data is isolated per company, and customers can delete their data. Free API tiers are used with dummy data only.
- **Bias and language:** Bengali and mixed-language documents are tested explicitly as their own accuracy group.

## 8. Language support

English and Bengali. Bengali text is read from the page image by the model and, where used, by Tesseract OCR (English plus Bengali). Bengali values are stored exactly as printed in Unicode and shown with a Bengali font. Numbers are normalised to Latin digits in structured fields.

## 9. Why it is different

- **Built for this workflow**, not generic invoice scanning: it understands how an invoice, a packing list and an LC must agree, and tracks LC and bond balances.
- **Reads Bangladeshi paperwork**, including Bengali and phone-photo scans.
- **Explainable checks:** rule-based findings a bank officer can follow.
- **Affordable and light:** a web app with no installation, priced for small exporters.

General alternatives are spreadsheets, ERP modules, forwarder or C&F software, and generic document-extraction tools. None is built around the document-agreement and LC-balance problem for small Bangladeshi exporters. **[FILL: add named competitors from your desk research, with one line on each.]**

## 10. Business model

**Model:** B2B software subscription per company, with limits by shipments and seats.

**Plans (starting proposal, confirm before launch)**

- **Pilot:** free for 30 days. 20 shipments, 100 documents, 3 users.
- **Starter:** **[FILL: price, proposed about USD 49 / month]**. 100 shipments and 500 documents per month, 5 users.
- **Growth:** **[FILL: price, proposed about USD 129 / month]**. 500 shipments and 2,500 documents per month, 15 users.
- **Enterprise / agents:** custom.

**Target:** about 50 paying companies at roughly USD 100 per month, which is about USD 5,000 monthly recurring revenue.

**Cost to serve:** AI and OCR cost per document is small compared with the price. **[FILL: measured average cost per document from the bake-off, and the resulting gross margin]**.

**Billing in v1:** manual invoice, bank transfer or bKash. Payment gateway integration is post-v1.

## 11. Go-to-market

1. **Pilot customers (before 13 Dec):** 2–3 exporters or documentation officers using real or anonymised documents. **[FILL: names or contacts]**
2. **Proof:** one measured result per pilot (for example, discrepancies caught, minutes saved per shipment).
3. **Channels after launch:** exporter associations and their events, C&F agents who serve many exporters, referrals from pilots, and a simple landing page with a demo video.
4. **Pricing wedge:** a free first month, then a low monthly price that is easier to approve than any ERP project.

## 12. Global readiness

The engine is document-type and rule driven. The same product extends to other garment-exporting countries with similar document sets (for example, Vietnam, Cambodia, Pakistan), to other regional languages through the same OCR-plus-model approach, and to buyer-side compliance teams. Currency, date and Incoterm handling are international from day one.

## 13. Risks and how we handle them

- **Model misreads a number.** Human confirmation, rules that cross-check, and the bake-off threshold for critical fields.
- **Bengali or handwriting accuracy is weaker.** Measured separately; flagged in the UI as needing review; model image reading backs up OCR.
- **Customers worry about data.** Per-company isolation, paid no-training tier for real data, delete-my-data, clear privacy page.
- **Free-tier limits or API outages.** Retry and queue, clear failure states, ability to switch model by one setting.
- **Slow adoption.** Free pilot, 10-minute first value, onboarding with sample data.
- **Scope creep before the deadline.** Hard P0 list in the Implementation Note; everything else is post-v1.

## 14. Roadmap after v1

- Bengali interface and Bengali email alerts.
- Automatic UD and bill-of-lading extraction.
- WhatsApp alerts.
- Payment gateway (bKash / SSLCommerz) and self-serve upgrade.
- PDF export of a complete bank submission file.
- Buyer portal and C&F multi-client workspaces.
- ERP and bank integrations.

## 15. Success measures

- **Activation:** a new user confirms their first document within 10 minutes of signup.
- **Accuracy:** critical-field accuracy at or above the bake-off pass threshold (starting at 95%) on live pilot documents.
- **Value:** discrepancies caught per shipment and minutes saved per shipment, as reported by pilots.
- **Retention:** pilot companies still active after 30 days.
- **Reliability:** uptime and processing success rate, tracked in monitoring.

## 16. How this maps to the Congress judging

The public criteria we saw score Innovation, Technical Execution and Business Model plus Global Readiness (0–20 each). We confirmed these from the event page; check the dashboard for the full final list.

- **Innovation:** AI reading plus a deterministic cross-document rule engine, with Bengali support, built around LC and bond balances.
- **Technical Execution:** multi-tenant, row-level-secured production app with queueing, retries, monitoring, tests and a measured bake-off (production-grade engineering suitable for real-world deployment).
- **Business Model and Global Readiness:** clear plans, measured unit cost, pilots, and a path to other garment exporting countries.

## 17. Five-minute pitch outline

1. The problem in one shipment story (30 s).
2. Live demo: upload an LC photo and an invoice, see discrepancies appear (2 min).
3. Why rules plus AI, and how Bengali is handled (45 s).
4. Pilot results and unit cost (45 s).
5. Business model, target and what we do next (60 s).

Prepare a backup recorded demo in case venue internet fails.

## 18. Decisions already made

- Product name: **ExportOps** (merges the earlier ExportDesk AI and BondIQ ideas).
- Ship date for the real, usable product: **13 Dec 2026**.
- LLM: **Google Gemini API**.
- OCR in v1, with **English and Bengali** support.
- Human confirmation on every document; rules, not AI, do the cross-checks.
- Manual billing in v1.
- Real customer data only on a paid no-training API tier.

## 19. Team and roles

- **Builder (developer, with Antigravity):** backend, data, AI pipeline, deployment.
- **Product lead (Yarin):** product decisions, UI design, sample documents, copy, pricing, demo video, submission pack.
- **Third member:** QA, pilot users, seed data, documentation, outreach.
- **NRB collaborator:** **[FILL: name and role, or “open”]**
- Contact for support: **[FILL: support email]** · Domain: **[FILL: domain]** · Legal / trading name for terms and invoices: **[FILL: name]**
