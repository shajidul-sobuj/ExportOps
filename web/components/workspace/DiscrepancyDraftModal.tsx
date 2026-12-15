'use client';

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
      notify(channel === 'email' ? 'Email draft copied.' : 'WhatsApp message copied.', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Could not copy. Select the text and copy it manually.', 'error');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="lg"
        title="Draft a discrepancy notice"
        description={
          <>
            From {draft.errorCount} open error{draft.errorCount === 1 ? '' : 's'} and {draft.warningCount} warning
            {draft.warningCount === 1 ? '' : 's'} on <span className="font-mono font-medium text-ink-1">{reference}</span>.
            Check the text before you send it.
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
                {channel === 'email' ? 'Open in mail app' : 'Open in WhatsApp'}
              </a>
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button type="button" variant="primary" onClick={() => void handleCopy()}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy text'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <SegmentedControl<Channel>
            label="Message type"
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'email', label: 'Email to buyer or bank' },
              { value: 'whatsapp', label: 'WhatsApp message' },
            ]}
          />
          <Textarea
            readOnly
            rows={12}
            value={activeText}
            aria-label={channel === 'email' ? 'Email draft' : 'WhatsApp draft'}
            className="font-mono text-xs leading-relaxed"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
