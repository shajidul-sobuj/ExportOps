import { describe, expect, it } from 'vitest';
import { computeShipmentMilestones } from '@/lib/shipments/milestones';

describe('Shipment Milestone Progress helper', () => {
  it('marks draft done and docs_uploaded current for a blank draft shipment', () => {
    const res = computeShipmentMilestones({
      shipmentStatus: 'draft',
      documents: [],
      openErrorCount: 0,
    });
    expect(res.completedCount).toBe(1);
    expect(res.steps[0].state).toBe('done');
    expect(res.steps[1].state).toBe('current');
    expect(res.blockerLabel).toBeNull();
  });

  it('marks reviewed current with prompt when docs are uploaded and needs_review', () => {
    const res = computeShipmentMilestones({
      shipmentStatus: 'in_progress',
      documents: [
        { doc_type: 'invoice', status: 'needs_review' },
        { doc_type: 'packing_list', status: 'confirmed' },
      ],
      openErrorCount: 0,
    });
    expect(res.steps[1].state).toBe('done');
    expect(res.steps[2].state).toBe('current');
    expect(res.blockerLabel).toContain('Review Studio');
  });

  it('marks checks_clear blocked when docs are confirmed but open errors exist', () => {
    const res = computeShipmentMilestones({
      shipmentStatus: 'in_progress',
      documents: [
        { doc_type: 'invoice', status: 'confirmed' },
        { doc_type: 'packing_list', status: 'confirmed' },
      ],
      openErrorCount: 2,
    });
    expect(res.steps[2].state).toBe('done');
    expect(res.steps[3].state).toBe('blocked');
    expect(res.blockerLabel).toContain('2 open errors');
  });

  it('marks ready_to_ship done and shipped current when shipment is ready_to_ship', () => {
    const res = computeShipmentMilestones({
      shipmentStatus: 'ready_to_ship',
      documents: [
        { doc_type: 'invoice', status: 'confirmed' },
        { doc_type: 'packing_list', status: 'confirmed' },
      ],
      openErrorCount: 0,
    });
    expect(res.completedCount).toBe(5);
    expect(res.steps[4].state).toBe('done');
    expect(res.steps[5].state).toBe('current');
  });

  it('marks all 6 stages done when shipment is shipped', () => {
    const res = computeShipmentMilestones({
      shipmentStatus: 'shipped',
      documents: [],
      openErrorCount: 0,
    });
    expect(res.completedCount).toBe(6);
    expect(res.steps.every((s) => s.state === 'done')).toBe(true);
  });
});
