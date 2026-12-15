import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { formatDhakaDate } from '@/lib/format';
import { RULE_COUNT, RULE_RANGE } from '@/lib/discrepancies/rule-catalogue';

export interface DiscrepancyDraftInput {
  reference: string;
  buyerName: string | null;
  lcNumber: string | null;
  plannedShipDate: string | null;
  findings: DiscrepancyItem[];
}

export interface DiscrepancyDraftOutput {
  openCount: number;
  errorCount: number;
  warningCount: number;
  emailSubject: string;
  emailBody: string;
  whatsappText: string;
  mailtoHref: string;
  whatsappHref: string;
}

export function buildDiscrepancyDrafts(input: DiscrepancyDraftInput): DiscrepancyDraftOutput {
  const openFindings = input.findings.filter((f) => f.status === 'open');
  const errors = openFindings.filter((f) => f.severity === 'error');
  const warnings = openFindings.filter((f) => f.severity === 'warning');
  const shipDateLabel = formatDhakaDate(input.plannedShipDate);
  const buyer = input.buyerName?.trim() || 'Valued Buyer / Commercial Team';
  const lcPart = input.lcNumber ? ` / LC ${input.lcNumber}` : '';

  const emailSubject =
    errors.length > 0
      ? `Action Required: Pre-Shipment Discrepancy & LC Amendment Request — ${input.reference}${lcPart}`
      : `Pre-Shipment Document Clarification — ${input.reference}${lcPart}`;

  const issueLines =
    openFindings.length === 0
      ? [`All ${RULE_COUNT} pre-shipment compliance checks (${RULE_RANGE}) are currently clear.`]
      : openFindings.map((f, idx) => {
          const sev = f.severity.toUpperCase();
          const detailLine = f.detail?.trim() || `${f.value_a ?? ''} vs ${f.value_b ?? ''}`.trim();
          return detailLine
            ? `${idx + 1}. [${f.rule_id} · ${sev}] ${f.title}\n   Details: ${detailLine}`
            : `${idx + 1}. [${f.rule_id} · ${sev}] ${f.title}`;
        });

  const emailBody = [
    `Dear ${buyer},`,
    '',
    `During our pre-shipment document compliance check for Shipment ${input.reference}${lcPart} (Planned Ship Date: ${shipDateLabel}), we identified the following item(s) requiring amendment or confirmation prior to bank submission:`,
    '',
    ...issueLines,
    '',
    'Please confirm whether you can issue the necessary LC amendment / discrepancy waiver or advise on document revision so we can meet the vessel cut-off without bank presentation delays.',
    '',
    'Best regards,',
    'Commercial & Export Documentation Team',
  ].join('\n');

  const waLines =
    openFindings.length === 0
      ? [`All ${RULE_COUNT} rules (${RULE_RANGE}) are clear.`]
      : openFindings.map((f, idx) => {
          const detailPart = f.detail?.trim() ? ` — ${f.detail.trim()}` : '';
          return `${idx + 1}. *[${f.rule_id}] ${f.title}*${detailPart}`;
        });

  const whatsappText = [
    `*ExportOps Pre-Shipment Notice*`,
    `Shipment: *${input.reference}*${input.lcNumber ? ` | LC: *${input.lcNumber}*` : ''}`,
    `Buyer: ${buyer} | Cut-off: ${shipDateLabel}`,
    `Open Findings: ${errors.length} Error(s), ${warnings.length} Warning(s)`,
    '',
    ...waLines,
    '',
    'Please advise on LC amendment / document revision before bank presentation.',
  ].join('\n');

  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  return {
    openCount: openFindings.length,
    errorCount: errors.length,
    warningCount: warnings.length,
    emailSubject,
    emailBody,
    whatsappText,
    mailtoHref,
    whatsappHref,
  };
}
