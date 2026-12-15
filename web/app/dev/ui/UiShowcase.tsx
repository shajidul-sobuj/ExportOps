'use client';

import { useState } from 'react';
import { AlertOctagon, CalendarClock, FileText, Inbox, Landmark, MoreHorizontal, Plus, Ship } from 'lucide-react';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Kbd,
  PageHeader,
  ProgressBar,
  Select,
  SkeletonCard,
  StatCard,
  Table,
  TBody,
  Td,
  Textarea,
  Th,
  THead,
  Tr,
} from '@/components/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '@/components/ui/tabs';
import { Dialog, DialogClose, DialogContent, DialogTrigger, DrawerContent } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipProvider } from '@/components/ui/tooltip';
import { SegmentedControl } from '@/components/ui/segmented';
import { DocStatusChip, SeverityChip, ShipmentStatusChip } from '@/components/domain/StatusChip';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-3">{title}</h2>
      {children}
    </section>
  );
}

function Gallery() {
  const [view, setView] = useState<'table' | 'map'>('table');
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Shipments / SAMPLE-SHIP-002"
        title="SAMPLE-SHIP-002"
        description="Northwind Retail GmbH · LC-2026-0457"
        meta={
          <>
            <ShipmentStatusChip status="in_progress" />
            <Badge tone="err" icon={AlertOctagon}>2 errors</Badge>
          </>
        }
        actions={
          <>
            <Button variant="secondary">Upload</Button>
            <Button variant="primary">Fix 2 errors</Button>
          </>
        }
      />

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary"><Plus className="h-4 w-4" />New shipment</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="link">Link action</Button>
          <Button variant="primary" loading>Saving</Button>
          <Button size="sm">Small</Button>
          <Button size="lg" variant="primary">Large CTA</Button>
          <Button size="icon" aria-label="More"><MoreHorizontal className="h-4 w-4" /></Button>
        </div>
      </Section>

      <Section title="Badges and status chips">
        <div className="flex flex-wrap items-center gap-2">
          {(['neutral', 'brand', 'ok', 'warn', 'err', 'info'] as const).map((t) => (
            <Badge key={t} tone={t} dot>{t}</Badge>
          ))}
          <DocStatusChip status="processing" />
          <DocStatusChip status="needs_review" />
          <DocStatusChip status="confirmed" />
          <DocStatusChip status="failed" />
          <SeverityChip severity="error" prefix="R13" />
          <SeverityChip severity="warning" prefix="R09" />
          <Badge tone="neutral" className="font-bengali">বাংলা</Badge>
        </div>
      </Section>

      <Section title="Stat cards">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Shipments with errors" value={1} hint="SAMPLE-SHIP-002" tone="err" icon={AlertOctagon} href="#" />
          <StatCard label="LCs expiring ≤ 14 days" value={1} hint="LC-2026-0457 · 11 days" tone="warn" icon={Landmark} href="#" />
          <StatCard label="Bonds expiring ≤ 14 days" value={0} hint="Nothing due" icon={CalendarClock} href="#" />
          <StatCard label="Missing documents" value={0} hint="All present" icon={FileText} href="#" />
        </div>
      </Section>

      <Section title="Banners">
        <div className="space-y-2">
          <Banner tone="warn" title="Needs review">Check the highlighted fields against the page, then confirm. Nothing is final until you confirm.</Banner>
          <Banner tone="err" title="Plan limit" action={<Button size="sm" variant="primary">Request upgrade</Button>}>
            You&apos;ve reached this month&apos;s limit on your pilot plan. Request an upgrade to continue.
          </Banner>
          <Banner tone="ok">No problems found. Documents agree with each other and with the LC.</Banner>
          <Banner tone="info">UD upload and reading is coming soon.</Banner>
        </div>
      </Section>

      <Section title="Progress">
        <div className="max-w-md space-y-3">
          <ProgressBar value={60} max={126} marker={120} label="LC use" />
          <ProgressBar value={118} max={126} marker={120} tone="warn" label="LC use near limit" />
          <ProgressBar value={130} max={130} marker={120} tone="err" label="LC use over limit" />
        </div>
      </Section>

      <Section title="Card + table + segmented control">
        <Card>
          <CardHeader
            title="At-risk shipments"
            description="Sorted by planned ship date, then severity"
            action={<SegmentedControl label="View" value={view} onChange={setView} options={[{ value: 'table', label: 'Table' }, { value: 'map', label: 'Map' }]} />}
          />
          <Table>
            <THead>
              <tr>
                <Th>Reference</Th>
                <Th>Buyer</Th>
                <Th>Ship date</Th>
                <Th numeric>Amount</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              <Tr>
                <Td className="font-mono font-medium text-ink-1">SAMPLE-SHIP-002</Td>
                <Td>Northwind Retail GmbH</Td>
                <Td>20 Dec 2026</Td>
                <Td numeric className="font-mono">USD 52,000.00</Td>
                <Td><ShipmentStatusChip status="in_progress" /></Td>
              </Tr>
              <Tr>
                <Td className="font-mono font-medium text-ink-1">SAMPLE-SHIP-001</Td>
                <Td className="font-bengali">নর্থউইন্ড রিটেইল</Td>
                <Td>29 Dec 2026</Td>
                <Td numeric className="font-mono">USD 78,000.00</Td>
                <Td><ShipmentStatusChip status="ready_to_ship" /></Td>
              </Tr>
            </TBody>
          </Table>
        </Card>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="documents">Documents <TabCount>3</TabCount></TabsTrigger>
            <TabsTrigger value="discrepancies">Discrepancies <TabCount tone="err">2</TabCount></TabsTrigger>
          </TabsList>
          <TabsContent value="overview"><p className="text-sm text-ink-2">Overview content.</p></TabsContent>
          <TabsContent value="documents"><p className="text-sm text-ink-2">Documents content.</p></TabsContent>
          <TabsContent value="discrepancies"><p className="text-sm text-ink-2">Discrepancies content.</p></TabsContent>
        </Tabs>
      </Section>

      <Section title="Form controls">
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Field label="Reference" htmlFor="f-ref" required hint="Unique per company">
            <Input id="f-ref" placeholder="SHIP-2026-041" />
          </Field>
          <Field label="Linked LC" htmlFor="f-lc">
            <Select id="f-lc" defaultValue="">
              <option value="">No LC</option>
              <option>LC-2026-0457</option>
            </Select>
          </Field>
          <Field label="Invoice total" htmlFor="f-amt" error="Required to confirm an invoice">
            <Input id="f-amt" aria-invalid="true" />
          </Field>
          <Field label="Notes" htmlFor="f-notes">
            <Textarea id="f-notes" />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <Checkbox defaultChecked /> Bill of Lading received
          </label>
        </div>
      </Section>

      <Section title="Overlays">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger asChild><Button>Open dialog</Button></DialogTrigger>
            <DialogContent
              title="Acknowledge finding"
              description="A short note is required."
              footer={
                <>
                  <DialogClose asChild><Button>Cancel</Button></DialogClose>
                  <Button variant="primary">Acknowledge</Button>
                </>
              }
            >
              <Field label="Note" htmlFor="ack-note"><Textarea id="ack-note" /></Field>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild><Button>Open drawer</Button></DialogTrigger>
            <DrawerContent title="Edit member">
              <div className="p-5 text-sm text-ink-2">Drawer body</div>
            </DrawerContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button>Menu</Button></DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem><Ship />Mark shipped</DropdownMenuItem>
              <DropdownMenuItem><FileText />Bank pack</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive><AlertOctagon />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip content="This value contains Bengali text. Please check it against the page.">
            <Button variant="ghost">Hover for tooltip</Button>
          </Tooltip>
          <span className="inline-flex items-center gap-1 text-sm text-ink-3">Search <Kbd>Ctrl K</Kbd></span>
        </div>
      </Section>

      <Section title="States">
        <div className="grid gap-3 lg:grid-cols-3">
          <Card><EmptyState icon={Inbox} title="Nothing at risk right now" description="Upload an LC or create a shipment to get started." action={<Button variant="primary" size="sm">New shipment</Button>} /></Card>
          <Card><ErrorState onRetry={() => undefined} /></Card>
          <SkeletonCard lines={4} />
        </div>
      </Section>
    </div>
  );
}

export default function UiShowcase() {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="grid min-h-screen lg:grid-cols-2">
        <div className="bg-canvas p-6 lg:p-10">
          <Gallery />
        </div>
        <div className="dark bg-canvas p-6 text-ink-1 lg:p-10">
          <Gallery />
        </div>
      </div>
    </TooltipProvider>
  );
}
