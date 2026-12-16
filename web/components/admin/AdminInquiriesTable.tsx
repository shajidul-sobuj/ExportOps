'use client';

import React, { useRef, useState } from 'react';
import {
  Copy,
  MoreHorizontal,
  PenLine,
  Reply,
  Trash2,
  UserCog,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export type InquiryStatus = 'open' | 'pending' | 'replied' | 'closed';

export interface InquiryRow {
  id: string;
  receivedDate: string;
  name: string;
  details: string;
  status: InquiryStatus;
  owner?: string;
}

export interface AdminInquiriesTableProps {
  items: readonly InquiryRow[];
  heading?: string;
  /** Render `h1` when standalone page, `h2` when nested under a page `h1`. */
  headingLevel?: 'h1' | 'h2';
  onItemsChange?: (next: InquiryRow[]) => void;
  onStatusUpdate?: (id: string, status: InquiryStatus) => Promise<void> | void;
  owners?: readonly string[];
}

const STATUS_LABEL: Record<InquiryStatus, string> = {
  open: 'Open',
  pending: 'Pending',
  replied: 'Replied',
  closed: 'Closed',
};

function statusBadgeClass(status: InquiryStatus): string {
  switch (status) {
    case 'open':
      return 'bg-[#165144]/10 dark:bg-[#41B784]/15 text-[#165144] dark:text-[#41B784] border-[#165144]/25 dark:border-[#41B784]/30';
    case 'pending':
      return 'bg-amber-500/10 text-amber-800 dark:text-[#EFC352] border-amber-600/25 dark:border-[#EFC352]/30';
    case 'replied':
      return 'bg-surface-2 text-ink-1 border-line-strong';
    case 'closed':
      return 'bg-surface-2 text-ink-3 border-line';
  }
}

const DEFAULT_OWNERS = ['Sajid Islam', 'Ferdowsi Yarin', 'Commercial Desk'] as const;

export default function AdminInquiriesTable({
  items,
  heading = 'Inquiries',
  headingLevel = 'h1',
  onItemsChange,
  onStatusUpdate,
  owners = DEFAULT_OWNERS,
}: AdminInquiriesTableProps) {
  const [localItems, setLocalItems] = useState<InquiryRow[]>(() => [...items]);
  const rows = onItemsChange ? [...items] : localItems;

  const commitRows = (next: InquiryRow[]) => {
    if (onItemsChange) {
      onItemsChange(next);
    } else {
      setLocalItems(next);
    }
  };

  // Dialog states
  const [editingRow, setEditingRow] = useState<InquiryRow | null>(null);
  const [editDetails, setEditDetails] = useState('');
  const [editStatus, setEditStatus] = useState<InquiryStatus>('open');

  const [replyRow, setReplyRow] = useState<InquiryRow | null>(null);
  const [replyBody, setReplyBody] = useState('');

  const [ownerRow, setOwnerRow] = useState<InquiryRow | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<string>(owners[0] ?? 'Commercial Desk');

  const [deletingRow, setDeletingRow] = useState<InquiryRow | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const menuTriggerRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const lastDeletingIdRef = useRef<string | null>(null);
  const wasDeletedRef = useRef(false);

  const openCount = rows.filter((r) => r.status === 'open').length;

  const openEdit = (row: InquiryRow) => {
    setEditingRow(row);
    setEditDetails(row.details);
    setEditStatus(row.status);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const updated = rows.map((r) =>
      r.id === editingRow.id
        ? { ...r, details: editDetails.trim() || r.details, status: editStatus }
        : r,
    );
    commitRows(updated);
    if (editStatus !== editingRow.status) {
      await onStatusUpdate?.(editingRow.id, editStatus);
    }
    setStatusMessage(`Updated inquiry from ${editingRow.name}.`);
    setEditingRow(null);
  };

  const openReply = (row: InquiryRow) => {
    setReplyRow(row);
    setReplyBody('');
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyRow) return;
    const updated = rows.map((r) =>
      r.id === replyRow.id ? { ...r, status: 'replied' as const } : r,
    );
    commitRows(updated);
    await onStatusUpdate?.(replyRow.id, 'replied');
    setStatusMessage(`Reply recorded for ${replyRow.name}.`);
    setReplyRow(null);
  };

  const duplicateRow = (row: InquiryRow) => {
    const idx = rows.findIndex((r) => r.id === row.id);
    const copy: InquiryRow = {
      ...row,
      id: `${row.id}-copy-${Date.now()}`,
      details: `${row.details} (copy)`,
    };
    const next = [...rows];
    next.splice(idx + 1, 0, copy);
    commitRows(next);
    setStatusMessage(`Duplicated inquiry from ${row.name}.`);
  };

  const openChangeOwner = (row: InquiryRow) => {
    setOwnerRow(row);
    setSelectedOwner(row.owner ?? owners[0] ?? 'Commercial Desk');
  };

  const saveOwner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerRow) return;
    const updated = rows.map((r) =>
      r.id === ownerRow.id ? { ...r, owner: selectedOwner } : r,
    );
    commitRows(updated);
    setStatusMessage(`Assigned inquiry from ${ownerRow.name} to ${selectedOwner}.`);
    setOwnerRow(null);
  };

  const confirmDelete = () => {
    if (!deletingRow) return;
    wasDeletedRef.current = true;
    const targetName = deletingRow.name;
    const targetId = deletingRow.id;
    commitRows(rows.filter((r) => r.id !== targetId));
    setStatusMessage(`Deleted the inquiry from ${targetName}.`);
    setDeletingRow(null);
  };

  const HeadingTag = headingLevel;

  return (
    <section aria-labelledby="inquiries-section-heading" className="space-y-4">
      {/* Section heading + count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <HeadingTag
            id="inquiries-section-heading"
            className={
              headingLevel === 'h1'
                ? 'text-2xl font-bold font-display tracking-[-0.025em] text-ink-1'
                : 'text-base font-semibold font-display text-ink-1'
            }
          >
            {heading}
          </HeadingTag>
          <span
            data-testid="inquiries-count"
            className="inline-flex items-center rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-ink-1"
          >
            {rows.length}
            <span className="sr-only"> total ({openCount} open)</span>
          </span>
          {openCount > 0 && (
            <span className="text-xs text-ink-3 tabular-nums">{openCount} open</span>
          )}
        </div>

        {statusMessage && (
          <p aria-live="polite" className="text-xs font-medium text-[#165144] dark:text-[#41B784]">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Inquiries table with grouped right-end row actions */}
      <div className="rounded-2xl border border-line bg-surface-1 overflow-x-auto">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-3">
            No inquiries in the queue right now.
          </div>
        ) : (
          <table
            data-testid="inquiries-table"
            className="w-full text-left border-collapse text-sm"
          >
            <thead>
              <tr className="bg-surface-2/70 border-b border-line text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  Received date
                </th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  Name
                </th>
                <th scope="col" className="py-3 px-4">
                  Details
                </th>
                <th scope="col" className="py-3 px-4 whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => {
                const nameId = `inquiry-name-${row.id}`;
                return (
                  <tr
                    key={row.id}
                    data-inquiry-row={row.id}
                    className="hover:bg-surface-2/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-ink-2 whitespace-nowrap">
                      {row.receivedDate}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span id={nameId} className="font-semibold text-ink-1">
                        {row.name}
                      </span>
                      {row.owner && (
                        <span className="block text-[11px] text-ink-3">Owner: {row.owner}</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-ink-2 max-w-md">
                      <span className="line-clamp-2">{row.details}</span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold',
                          statusBadgeClass(row.status),
                        )}
                      >
                        {STATUS_LABEL[row.status]}
                      </span>
                    </td>

                    {/* Right-aligned grouped row actions: ALWAYS identical 3 buttons in exact same order */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div
                        data-row-actions={row.id}
                        className="inline-flex items-center justify-end gap-1.5"
                      >
                        <button
                          type="button"
                          aria-describedby={nameId}
                          onClick={() => openEdit(row)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 px-2.5 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
                        >
                          <PenLine className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          aria-describedby={nameId}
                          onClick={() => openReply(row)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 px-2.5 text-xs font-semibold text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
                        >
                          <Reply className="w-3.5 h-3.5 text-ink-3" aria-hidden="true" />
                          <span>Reply</span>
                        </button>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              ref={(el) => {
                                menuTriggerRefs.current.set(row.id, el);
                              }}
                              type="button"
                              aria-label={`Other actions for ${row.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-surface-1 hover:bg-surface-2 text-ink-2 hover:text-ink-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165144]/40 dark:focus-visible:ring-[#41B784]/45"
                            >
                              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </DropdownMenuTrigger>

                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onSelect={() => duplicateRow(row)}>
                              <Copy aria-hidden="true" />
                              <span>Duplicate</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => openChangeOwner(row)}>
                              <UserCog aria-hidden="true" />
                              <span>Change owner</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              destructive
                              onSelect={() => {
                                wasDeletedRef.current = false;
                                lastDeletingIdRef.current = row.id;
                                setDeletingRow(row);
                              }}
                            >
                              <Trash2 aria-hidden="true" />
                              <span>Delete…</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={Boolean(editingRow)} onOpenChange={(open) => !open && setEditingRow(null)}>
        <DialogContent
          title={editingRow ? `Edit inquiry — ${editingRow.name}` : 'Edit inquiry'}
          description="Update the inquiry details or status."
        >
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-inquiry-details" className="block text-xs font-semibold text-ink-1">
                Details
              </label>
              <textarea
                id="edit-inquiry-details"
                rows={3}
                value={editDetails}
                onChange={(e) => setEditDetails(e.target.value)}
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-inquiry-status" className="block text-xs font-semibold text-ink-1">
                Status
              </label>
              <select
                id="edit-inquiry-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as InquiryStatus)}
                className="w-full h-10 rounded-lg bg-surface-2 border border-line-strong px-3 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
              >
                <option value="open">Open</option>
                <option value="pending">Pending</option>
                <option value="replied">Replied</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="h-9 px-3.5 rounded-xl border border-line-strong bg-surface-2 text-xs font-semibold text-ink-1 hover:bg-surface-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-xs font-semibold"
              >
                Save changes
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reply Dialog */}
      <Dialog open={Boolean(replyRow)} onOpenChange={(open) => !open && setReplyRow(null)}>
        <DialogContent
          title={replyRow ? `Reply to ${replyRow.name}` : 'Reply'}
          description={replyRow ? replyRow.details : undefined}
        >
          <form onSubmit={sendReply} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reply-inquiry-body" className="block text-xs font-semibold text-ink-1">
                Message
              </label>
              <textarea
                id="reply-inquiry-body"
                rows={4}
                required
                placeholder="Write your reply…"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                className="w-full rounded-lg bg-surface-2 border border-line-strong px-3 py-2 text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReplyRow(null)}
                className="h-9 px-3.5 rounded-xl border border-line-strong bg-surface-2 text-xs font-semibold text-ink-1 hover:bg-surface-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-xs font-semibold"
              >
                Send reply
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change Owner Dialog */}
      <Dialog open={Boolean(ownerRow)} onOpenChange={(open) => !open && setOwnerRow(null)}>
        <DialogContent
          title={ownerRow ? `Change owner — ${ownerRow.name}` : 'Change owner'}
          description="Assign this inquiry to another team member."
        >
          <form onSubmit={saveOwner} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="inquiry-owner-select" className="block text-xs font-semibold text-ink-1">
                Owner
              </label>
              <select
                id="inquiry-owner-select"
                value={selectedOwner}
                onChange={(e) => setSelectedOwner(e.target.value)}
                className="w-full h-10 rounded-lg bg-surface-2 border border-line-strong px-3 text-sm text-ink-1 focus:outline-none focus:ring-2 focus:ring-[#165144]/30 dark:focus:ring-[#41B784]/35"
              >
                {owners.map((owner) => (
                  <option key={owner} value={owner}>
                    {owner}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOwnerRow(null)}
                className="h-9 px-3.5 rounded-xl border border-line-strong bg-surface-2 text-xs font-semibold text-ink-1 hover:bg-surface-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] text-xs font-semibold"
              >
                Save owner
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => {
          if (!open) setDeletingRow(null);
        }}
      >
        <DialogContent
          title={deletingRow ? `Delete the inquiry from ${deletingRow.name}?` : 'Delete inquiry?'}
          description="This inquiry will be permanently removed from the list and cannot be recovered."
          onCloseAutoFocus={(e) => {
            if (!wasDeletedRef.current && lastDeletingIdRef.current) {
              e.preventDefault();
              menuTriggerRefs.current.get(lastDeletingIdRef.current)?.focus();
            }
          }}
        >
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeletingRow(null)}
              className="h-9 px-3.5 rounded-xl border border-line-strong bg-surface-2 text-xs font-semibold text-ink-1 hover:bg-surface-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="h-9 px-4 rounded-xl bg-[#B83232] hover:bg-[#992828] dark:bg-[#DD5555] dark:hover:bg-[#c94747] text-white text-xs font-semibold"
            >
              Delete
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
