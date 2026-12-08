export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_UPLOAD_MIMES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedUploadMime = (typeof ALLOWED_UPLOAD_MIMES)[number];

export const DOC_TYPES = [
  'invoice',
  'packing_list',
  'letter_of_credit',
  'bill_of_lading',
  'utilization_declaration',
  'other',
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_STATUSES = [
  'uploaded',
  'queued',
  'processing',
  'needs_review',
  'confirmed',
  'failed',
] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export const SHIPMENT_STATUSES = [
  'draft',
  'in_progress',
  'ready_to_ship',
  'shipped',
  'closed',
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

const MIME_TO_EXT: Record<AllowedUploadMime, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function isAllowedMime(mime: string): mime is AllowedUploadMime {
  return (ALLOWED_UPLOAD_MIMES as readonly string[]).includes(mime);
}

export function extensionForMime(mime: AllowedUploadMime): string {
  return MIME_TO_EXT[mime];
}

export function buildOriginalStoragePath(
  companyId: string,
  documentId: string,
  mime: AllowedUploadMime
): string {
  return `${companyId}/${documentId}/original.${extensionForMime(mime)}`;
}

/**
 * Inspect leading file magic bytes to verify the real binary format (Section 7.2 & 15.1).
 */
export function detectMimeFromMagicBytes(bytes: Uint8Array): AllowedUploadMime | null {
  if (bytes.length < 4) return null;

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  invoice: 'Commercial Invoice',
  packing_list: 'Packing List',
  letter_of_credit: 'Letter of Credit',
  bill_of_lading: 'Bill of Lading (B/L)',
  utilization_declaration: 'Utilization Declaration (UD)',
  other: 'Other Document',
};
