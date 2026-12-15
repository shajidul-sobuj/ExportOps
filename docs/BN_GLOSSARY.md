# বাংলা Interface Glossary

The words the বাংলা workspace uses for trade and product terms. Every string in `web/lib/i18n/messages/*.ts` follows this list, so one idea always reads the same way on every screen.

**Status:** machine-assisted first pass. **A native speaker who works in RMG export documentation must review it before the showcase.**

## Rules

1. **Interface only.** Text read from customer documents is shown exactly as printed. This covers Bengali, English, numbers, LC numbers, HS codes and amounts.
2. **Latin digits.** Numbers, money, dates and quantities stay in Latin digits (`6,000 PCS`, `USD 49,500.00`, `25 Dec 2026`). Banks and customs papers use them, and users compare them against the printed document.
3. **Use the industry's loanwords.** Export staff in Dhaka and Chattogram say *শিপমেন্ট*, *এলসি*, *ইনভয়েস*. Pure-Bengali coinages such as *রপ্তানি চালান* for a shipment read as formal and are harder to scan. Use the transliterated term when the industry uses it.
4. **Codes stay Latin.** Rule IDs (R01–R28), document codes (B/L, UD, HS), plan names (Starter, Growth, Enterprise) and currency codes are never transliterated.
5. **Bank documents stay English.** The Bank Pack report, discrepancy notice drafts and billing invoices are English, because they are sent to banks and buyers.
6. **Tone.** Use polite imperative (*করুন*) for actions and short noun phrases for labels. Avoid *আপনি* where the sentence works without it.
7. **Counts.** Bengali uses one form for every count, with the classifier *টি* (`{count}টি ডকুমেন্ট`).

## Terms

| English | বাংলা | Note |
|---|---|---|
| Dashboard | ড্যাশবোর্ড | |
| Shipment | শিপমেন্ট | |
| Document | ডকুমেন্ট | not নথি; staff say "ডকুমেন্ট" |
| Letter of Credit (LC) | এলসি / লেটার অব ক্রেডিট | short form in navigation |
| Bond / bonded warehouse | বন্ড | |
| Commercial Invoice | কমার্শিয়াল ইনভয়েস | |
| Packing List | প্যাকিং লিস্ট | |
| Bill of Lading | বিল অব লেডিং (B/L) | |
| Utilization Declaration | ইউটিলাইজেশন ডিক্লারেশন (UD) | |
| Discrepancy | গরমিল | bank term for a mismatch |
| Finding | ফাইন্ডিং / গরমিল | a single discrepancy result |
| Rule | রুল | with ID: "রুল R07" |
| Review | রিভিউ | |
| Confirm (extracted fields) | নিশ্চিত করুন | |
| Needs review | রিভিউ দরকার | |
| Resolved | সমাধান হয়েছে | |
| Acknowledged | স্বীকৃত | |
| Error | ত্রুটি | |
| Warning | সতর্কতা | |
| Expiry / expires | মেয়াদ / মেয়াদ শেষ | |
| Expired | মেয়াদোত্তীর্ণ | |
| Latest shipment date | সর্বশেষ শিপমেন্টের তারিখ | LC field |
| Presentation period | উপস্থাপনের সময়সীমা | LC field |
| Quantity | পরিমাণ | |
| Amount | অ্যামাউন্ট / মূল্য | money: মূল্য |
| Buyer | বায়ার | |
| Beneficiary | বেনিফিশিয়ারি | |
| Consignee | কনসাইনি | |
| Port of loading | লোডিং বন্দর | |
| Port of discharge | খালাস বন্দর | |
| Notification | বিজ্ঞপ্তি | |
| Settings | সেটিংস | |
| Upload | আপলোড | |
| Draft (state) | খসড়া | |
| Bank Pack | ব্যাংক প্যাক | product name kept |
| Review Studio | রিভিউ স্টুডিও | product name kept |
| Plan / subscription | প্ল্যান | |
| Team member | টিম সদস্য | |
| Company / factory | কোম্পানি / ফ্যাক্টরি | |
