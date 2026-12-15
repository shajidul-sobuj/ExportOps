'use client';
import { useLanguage } from '@/components/domain/LanguageContext';

import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import type { DiscrepancyItem } from '@/components/domain/FindingCard';
import { useToast } from '@/components/domain/ToastContext';
import { buildDiscrepancyDrafts } from '@/lib/discrepancies/draft';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/form';
import { SegmentedControl } from '@/components/ui/segmented';

type Channel = 'email' | 'whatsapp';

/** Buyer/bank email or WhatsApp notice drafted from a shipment's open findings. */
export default function DiscrepancyDraftModal({
  open,
  onClose,
  reference,
  buyerName,
  lcNumber,
  plannedShipDate,
  findings,
}: {
  open: boolean;
  onClose: () => void;
  reference: string;
  buyerName: string | null;
  lcNumber: string | null;
  plannedShipDate: string | null;
  findings: DiscrepancyItem[];
}) {
  const { notify } = useToast();
  const { t, tn } = useLanguage();
  const [channel, setChannel] = useState<Channel>('email');
  const [copied, setCopied] = useState(false);

  const draft = useMemo(
    () => buildDiscrepancyDrafts({ reference, buyerName, lcNumber, plannedShipDate, findings }),
    [reference, buyerName, lcNumber, plannedShipDate, findings]
  );

  const activeText = channel === 'email' ? `Subject: ${draft.emailSubject}\n\n${draft.emailBody}` : draft.whatsappText;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      notify(channel === 'email' ? t('draft.email_copied') : t('draft.whatsapp_copied'), 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify(t('draft.copy_failed'), 'error');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="lg"
        title={t('draft.title')}
        description={
          <>
            {t('draft.from_findings', { errors: tn('count.errors', draft.errorCount), warnings: tn('count.warnings', draft.warningCount) })}{' '}
            <span className="font-mono font-medium text-ink-1">{reference}</span>. {t('draft.check_before_send')}
          </>
        }
        footer={
          <>
            <Button asChild variant="ghost" className="mr-auto">
              <a
                href={channel === 'email' ? draft.mailtoHref : draft.whatsappHref}
                target={channel === 'whatsapp' ? '_blank' : undefined}
                rel={channel === 'whatsapp' ? 'noopener noreferrer' : undefined}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {channel === 'email' ? t('draft.open_mail') : t('draft.open_whatsapp')}
              </a>
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              {t('action.close')}
            </Button>
            <Button type="button" variant="primary" onClick={() => void handleCopy()}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? t('draft.copied') : t('draft.copy_text')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <SegmentedControl<Channel>
            label={t('draft.message_type')}
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'email', label: t('draft.email_option') },
              { value: 'whatsapp', label: t('draft.whatsapp_option') },
            ]}
          />
          <Textarea
            readOnly
            rows={12}
            value={activeText}
            aria-label={channel === 'email' ? t('draft.email_label') : t('draft.whatsapp_label')}
            className="font-mono text-xs leading-relaxed"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
