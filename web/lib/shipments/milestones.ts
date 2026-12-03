import type { DocStatus, DocType, ShipmentStatus } from '@/lib/documents/constants';

export type MilestoneKey =
  | 'draft'
  | 'docs_uploaded'
  | 'reviewed'
  | 'checks_clear'
  | 'ready_to_ship'
  | 'shipped';

export type MilestoneState = 'done' | 'current' | 'blocked' | 'upcoming';

export interface MilestoneStep {
  key: MilestoneKey;
  label: string;
  state: MilestoneState;
}

export interface MilestoneSummary {
  steps: MilestoneStep[];
  completedCount: number;
  blockerLabel: string | null;
}

export function computeShipmentMilestones(input: {
  shipmentStatus: ShipmentStatus;
  documents: { doc_type: DocType; status: DocStatus }[];
  openErrorCount: number;
}): MilestoneSummary {
  const { shipmentStatus, documents, openErrorCount } = input;
  const isShippedOrClosed = shipmentStatus === 'shipped' || shipmentStatus === 'closed';
  const isReadyOrBeyond = shipmentStatus === 'ready_to_ship' || isShippedOrClosed;

  const hasUploadedCoreDoc = documents.some(
    (d) => d.doc_type === 'invoice' || d.doc_type === 'packing_list'
  );
  const confirmedTypes = new Set(
    documents.filter((d) => d.status === 'confirmed').map((d) => d.doc_type)
  );
  const coreDocsConfirmed =
    confirmedTypes.has('invoice') && confirmedTypes.has('packing_list');
  const hasFailedDoc = documents.some((d) => d.status === 'failed');
  const hasNeedsReviewDoc = documents.some((d) => d.status === 'needs_review');

  const checksClear = (coreDocsConfirmed && openErrorCount === 0) || isReadyOrBeyond;

  const doneFlags: Record<MilestoneKey, boolean> = {
    draft: true,
    docs_uploaded: hasUploadedCoreDoc || isReadyOrBeyond,
    reviewed: coreDocsConfirmed || isReadyOrBeyond,
    checks_clear: checksClear,
    ready_to_ship: isReadyOrBeyond,
    shipped: isShippedOrClosed,
  };

  const ordered: { key: MilestoneKey; label: string }[] = [
    { key: 'draft', label: 'Draft' },
    { key: 'docs_uploaded', label: 'Docs uploaded' },
    { key: 'reviewed', label: 'Reviewed' },
    { key: 'checks_clear', label: 'Checks clear' },
    { key: 'ready_to_ship', label: 'Ready to ship' },
    { key: 'shipped', label: 'Shipped' },
  ];

  let foundActive = false;
  let blockerLabel: string | null = null;

  const steps: MilestoneStep[] = ordered.map((item) => {
    if (doneFlags[item.key]) {
      return { ...item, state: 'done' };
    }
    if (!foundActive) {
      foundActive = true;
      if (item.key === 'checks_clear' && openErrorCount > 0) {
        blockerLabel = `${openErrorCount} open error${openErrorCount > 1 ? 's' : ''} must be resolved or acknowledged before shipping`;
        return { ...item, state: 'blocked' };
      }
      if (item.key === 'reviewed' && hasFailedDoc && !hasNeedsReviewDoc) {
        blockerLabel = 'Extraction failed on a document — retry or enter manually';
        return { ...item, state: 'blocked' };
      }
      if (item.key === 'reviewed' && hasNeedsReviewDoc) {
        blockerLabel = 'Confirm extracted documents in Review Studio';
      }
      return { ...item, state: 'current' };
    }
    return { ...item, state: 'upcoming' };
  });

  const completedCount = steps.filter((s) => s.state === 'done').length;

  return { steps, completedCount, blockerLabel };
}
