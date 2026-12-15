'use client';
import { useLanguage } from '@/components/domain/LanguageContext';
import { fieldLabel } from '@/lib/i18n/labels';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil } from 'lucide-react';
import { Banner, Button, Field, Input } from '@/components/ui';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';

export interface LcEditableFields {
  id: string;
  lc_number: string;
  currency: string;
  amount: number;
  tol_plus: number;
  tol_minus: number;
  expiry_date: string | null;
  latest_shipment_date: string | null;
  presentation_days: number | null;
  incoterm: string | null;
  port_of_loading: string | null;
  port_of_discharge: string | null;
}

export default function LcEditModalButton({ lc }: { lc: LcEditableFields }) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(lc.amount));
  const [tolPlus, setTolPlus] = useState(String(lc.tol_plus));
  const [tolMinus, setTolMinus] = useState(String(lc.tol_minus));
  const [expiryDate, setExpiryDate] = useState(lc.expiry_date ?? '');
  const [latestShipDate, setLatestShipDate] = useState(lc.latest_shipment_date ?? '');
  const [presentationDays, setPresentationDays] = useState(
    lc.presentation_days !== null ? String(lc.presentation_days) : ''
  );
  const [incoterm, setIncoterm] = useState(lc.incoterm ?? '');
  const [pol, setPol] = useState(lc.port_of_loading ?? '');
  const [pod, setPod] = useState(lc.port_of_discharge ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/lcs/${encodeURIComponent(lc.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number.parseFloat(amount),
          tol_plus: Number.parseFloat(tolPlus) || 0,
          tol_minus: Number.parseFloat(tolMinus) || 0,
          expiry_date: expiryDate || null,
          latest_shipment_date: latestShipDate || null,
          presentation_days: presentationDays ? Number.parseInt(presentationDays, 10) : null,
          incoterm: incoterm.trim() || null,
          port_of_loading: pol.trim() || null,
          port_of_discharge: pod.trim() || null,
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? t('lc.update_failed'));
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError(t('lc.update_network'));
    } finally {
      setSaving(false);
    }
  }

  const fields: { id: string; label: string; value: string; set: (v: string) => void; type?: string; numeric?: boolean }[] = [
    { id: 'lc-amount', label: t('lc.f_amount', { currency: lc.currency }), value: amount, set: setAmount, type: 'number', numeric: true },
    { id: 'lc-tol-plus', label: fieldLabel(locale, 'Tolerance + (%)'), value: tolPlus, set: setTolPlus, type: 'number', numeric: true },
    { id: 'lc-tol-minus', label: fieldLabel(locale, 'Tolerance - (%)'), value: tolMinus, set: setTolMinus, type: 'number', numeric: true },
    { id: 'lc-expiry', label: t('bonds.f_expiry'), value: expiryDate, set: setExpiryDate, type: 'date' },
    { id: 'lc-latest-ship', label: t('lc.t_latest_ship'), value: latestShipDate, set: setLatestShipDate, type: 'date' },
    { id: 'lc-presentation', label: t('lc.f_presentation'), value: presentationDays, set: setPresentationDays, type: 'number', numeric: true },
    { id: 'lc-incoterm', label: t('lc.t_incoterm'), value: incoterm, set: setIncoterm },
    { id: 'lc-pol', label: t('ship.f_pol'), value: pol, set: setPol },
    { id: 'lc-pod', label: t('ship.f_pod'), value: pod, set: setPod },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          {t('lc.edit_terms')}
        </Button>
      </DialogTrigger>
      <DialogContent
        size="lg"
        title={
          <>
            {t('lc.edit_terms_of')} <span className="font-mono">{lc.lc_number}</span>
          </>
        }
        description={t('lc.edit_desc')}
        footer={
          <>
            <DialogClose asChild>
              <Button variant="ghost">{t('action.cancel')}</Button>
            </DialogClose>
            <Button type="submit" form="lc-edit-form" variant="primary" loading={saving}>
              {t('lc.save_terms')}
            </Button>
          </>
        }
      >
        <form id="lc-edit-form" onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {fields.map((f) => (
            <Field key={f.id} label={f.label} htmlFor={f.id}>
              <Input
                id={f.id}
                type={f.type ?? 'text'}
                step={f.type === 'number' ? 'any' : undefined}
                className={f.numeric ? 'tabular-nums' : undefined}
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
              />
            </Field>
          ))}
          {error && (
            <Banner tone="err" className="sm:col-span-3">
              {error}
            </Banner>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
