import React, { useEffect, useState } from 'react';
import {
  Save, Trash2, Link2, Copy, Check, RefreshCw, Lock, Unlock, Plus, X, ClipboardList,
} from 'lucide-react';
import { Button, Card, Input, Badge, DataLoading } from '../../components/ui';
import QueryErrorBanner, { getQueryErrorMessage } from '../../components/ui/QueryErrorBanner';
import { useConfirm } from '../../contexts/confirmContext';
import {
  useShow, useShowsMeta, useUpdateShow, useDeleteShow, useUpdateShowStep, useAddTechRiderVersion,
  useSaveItinerary, useUpdateShowLogistics, useIssueLogisticsLink, useDisableLogisticsLink,
  useUserDirectory,
} from '../../hooks/useTaskmasterQueries';
import { formatDisplayDate, formatDisplayDateTime } from '../../utils/dateDisplay';
import {
  STATUS_LABELS, STEP_STATUS_LABELS, LOGISTICS_LABELS, POST_SHOW_LABELS, BRAND_LABELS,
  apiErrorMessage, toDateInput, formatMoney,
} from './showLabels';

const selectClass = 'w-full px-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-bg-border)] rounded-[var(--radius-atomic)] text-sm';
const labelClass = 'text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block';

function Section({ title, children, action }) {
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  );
}

function SaveState({ error, saved }) {
  if (error) return <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>;
  if (saved) return <p className="text-xs text-[var(--color-text-muted)]" aria-live="polite">Saved</p>;
  return null;
}

function useSaver() {
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const run = async (fn) => {
    setError('');
    setSaved(false);
    try {
      const out = await fn();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      return out;
    } catch (err) {
      setError(apiErrorMessage(err));
      return null;
    }
  };
  return { error, saved, run };
}

function OverviewSection({ show, users }) {
  const update = useUpdateShow();
  const saver = useSaver();
  const [edits, setEdits] = useState({});
  const d = {
    title: show.title || '',
    status: show.status,
    brand: show.brand,
    city: show.city || '',
    venue: show.venue || '',
    showDate: toDateInput(show.showDate),
    manager: show.manager?._id || '',
    promoterName: show.promoter?.name || '',
    promoterCompany: show.promoter?.company || '',
    promoterPhone: show.promoter?.phone || '',
    promoterEmail: show.promoter?.email || '',
    approverName: show.creativeApprover?.name || '',
    approverContact: show.creativeApprover?.contact || '',
    ...edits,
  };
  const set = (k) => (e) => setEdits((x) => ({ ...x, [k]: e.target.value }));
  const save = () => saver.run(async () => {
    await update.mutateAsync({
      id: show._id,
      data: {
        title: d.title,
        status: d.status,
        brand: d.brand,
        city: d.city,
        venue: d.venue,
        showDate: d.showDate || null,
        manager: d.manager || null,
        promoter: { name: d.promoterName, company: d.promoterCompany, phone: d.promoterPhone, email: d.promoterEmail },
        creativeApprover: { name: d.approverName, contact: d.approverContact },
      },
    });
    setEdits({});
  });

  return (
    <Section
      title="Show details"
      action={<Button size="sm" onClick={save} disabled={update.isPending} className="gap-1"><Save size={14} /> Save</Button>}
    >
      <SaveState {...saver} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input label="Show name" value={d.title || ''} onChange={set('title')} maxLength={200} />
        <div className="space-y-1">
          <label htmlFor="show-status" className={labelClass}>Status</label>
          <select id="show-status" className={selectClass} value={d.status || 'planning'} onChange={set('status')}>
            {Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="show-brand" className={labelClass}>Show type</label>
          <select id="show-brand" className={selectClass} value={d.brand || 'other'} onChange={set('brand')}>
            {Object.entries(BRAND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <Input label="City" value={d.city || ''} onChange={set('city')} maxLength={120} />
        <Input label="Venue" value={d.venue || ''} onChange={set('venue')} maxLength={300} />
        <Input label="Show date" type="date" value={d.showDate || ''} onChange={set('showDate')} />
        <div className="space-y-1">
          <label htmlFor="show-manager" className={labelClass}>Artist manager (gets change alerts)</label>
          <select id="show-manager" className={selectClass} value={d.manager || ''} onChange={set('manager')}>
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
          </select>
        </div>
        <Input label="Creative approver" value={d.approverName || ''} onChange={set('approverName')} maxLength={120} hint="Who signs off client-made publicity" />
        <Input label="Approver contact" value={d.approverContact || ''} onChange={set('approverContact')} maxLength={200} />
      </div>
      <p className={labelClass}>Promoter</p>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input label="Name" value={d.promoterName || ''} onChange={set('promoterName')} maxLength={120} />
        <Input label="Company" value={d.promoterCompany || ''} onChange={set('promoterCompany')} maxLength={200} />
        <Input label="Phone" value={d.promoterPhone || ''} onChange={set('promoterPhone')} maxLength={40} />
        <Input label="Email" type="email" value={d.promoterEmail || ''} onChange={set('promoterEmail')} maxLength={200} />
      </div>
    </Section>
  );
}

function CommercialsSection({ show, threshold }) {
  const update = useUpdateShow();
  const saver = useSaver();
  const [edits, setEdits] = useState({});
  const d = {
    fee: show.commercials?.fee ?? 0,
    currency: show.commercials?.currency || 'INR',
    amountReceived: show.commercials?.amountReceived ?? 0,
    termSheetSigned: Boolean(show.commercials?.termSheetSigned),
    lawyerLooped: Boolean(show.commercials?.lawyerLooped),
    notes: show.commercials?.notes || '',
    ...edits,
  };
  const save = () => saver.run(async () => {
    await update.mutateAsync({
      id: show._id,
      data: { commercials: { ...d, fee: Number(d.fee) || 0, amountReceived: Number(d.amountReceived) || 0 } },
    });
    setEdits({});
  });
  const setVideoByte = (patch) => saver.run(() => update.mutateAsync({ id: show._id, data: { videoByte: patch } }));
  const pct = show.paymentPercent || 0;
  const unlocked = Boolean(show.videoByte?.unlocked);

  return (
    <Section
      title="Commercials & payment"
      action={<Button size="sm" onClick={save} disabled={update.isPending} className="gap-1"><Save size={14} /> Save</Button>}
    >
      <SaveState {...saver} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input label="Fee" type="number" min="0" value={d.fee ?? ''} onChange={(e) => setEdits((x) => ({ ...x, fee: e.target.value }))} />
        <Input label="Received so far" type="number" min="0" value={d.amountReceived ?? ''} onChange={(e) => setEdits((x) => ({ ...x, amountReceived: e.target.value }))} />
        <div className="space-y-1">
          <label htmlFor="show-currency" className={labelClass}>Currency</label>
          <select id="show-currency" className={selectClass} value={d.currency || 'INR'} onChange={(e) => setEdits((x) => ({ ...x, currency: e.target.value }))}>
            {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={Boolean(d.termSheetSigned)} onChange={(e) => setEdits((x) => ({ ...x, termSheetSigned: e.target.checked }))} />
          Term sheet signed
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={Boolean(d.lawyerLooped)} onChange={(e) => setEdits((x) => ({ ...x, lawyerLooped: e.target.checked }))} />
          Lawyer looped in on term sheet
        </label>
      </div>
      <Input label="Notes" multiline rows={2} value={d.notes || ''} onChange={(e) => setEdits((x) => ({ ...x, notes: e.target.value }))} maxLength={4000} />
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span>Paid {formatMoney(show.commercials?.amountReceived, show.commercials?.currency)} of {formatMoney(show.commercials?.fee, show.commercials?.currency)}</span>
          <span className="tabular-nums">{pct}%</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--color-bg-border)] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Payment received">
          <div className="h-full bg-[var(--color-action-primary)]" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 p-3 rounded-[var(--radius-atomic)] border border-[var(--color-bg-border)]">
        {unlocked ? <Unlock size={16} aria-hidden /> : <Lock size={16} aria-hidden />}
        <div className="flex-1 min-w-[12rem]">
          <p className="text-sm font-semibold">Video byte for the client</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {unlocked ? 'Unlocked — 50% payment received.' : `Locked until ${threshold}% of the fee is received.`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={!unlocked} checked={Boolean(show.videoByte?.recorded)} onChange={(e) => setVideoByte({ recorded: e.target.checked })} />
          Recorded
        </label>
        <Button size="sm" variant="outline" disabled={!unlocked || Boolean(show.videoByte?.sharedAt)} onClick={() => setVideoByte({ sharedAt: new Date().toISOString() })}>
          {show.videoByte?.sharedAt ? `Shared ${formatDisplayDate(show.videoByte.sharedAt)}` : 'Mark shared'}
        </Button>
      </div>
    </Section>
  );
}

function StepRow({ show, step, users }) {
  const updateStep = useUpdateShowStep();
  const saver = useSaver();
  const [notes, setNotes] = useState(step.notes || '');
  useEffect(() => setNotes(step.notes || ''), [step.notes]);
  const save = (data) => saver.run(() => updateStep.mutateAsync({ id: show._id, stepKey: step.key, data }));
  const idBase = `step-${step.key}`;

  return (
    <li className="py-3 border-b border-[var(--color-bg-border)] last:border-0 space-y-2">
      <div className="flex flex-wrap items-start gap-2 justify-between">
        <div className="min-w-[14rem] flex-1">
          <p className="text-sm font-semibold">{step.title}</p>
          <p className="text-xs text-[var(--color-text-muted)]">Owner: {step.assignee?.name || step.ownerLabel || 'Unassigned'}{step.completedAt ? ` · done ${formatDisplayDate(step.completedAt)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label htmlFor={`${idBase}-status`} className="sr-only">Status for {step.title}</label>
          <select id={`${idBase}-status`} className={`${selectClass} w-auto`} value={step.status} onChange={(e) => save({ status: e.target.value })}>
            {Object.entries(STEP_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <label htmlFor={`${idBase}-assignee`} className="sr-only">Assignee for {step.title}</label>
          <select id={`${idBase}-assignee`} className={`${selectClass} w-auto`} value={step.assignee?._id || ''} onChange={(e) => save({ assignee: e.target.value || null })}>
            <option value="">{step.ownerLabel || 'Unassigned'}</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
          </select>
          <label htmlFor={`${idBase}-due`} className="sr-only">Due date for {step.title}</label>
          <input id={`${idBase}-due`} type="date" className={`${selectClass} w-auto`} value={toDateInput(step.dueDate)} onChange={(e) => save({ dueDate: e.target.value || null })} />
        </div>
      </div>
      <Input
        aria-label={`Notes for ${step.title}`}
        placeholder="Notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => { if (notes !== (step.notes || '')) save({ notes }); }}
        maxLength={4000}
      />
      <SaveState {...saver} />
    </li>
  );
}

function LogisticsSection({ show, fieldKeys }) {
  const issue = useIssueLogisticsLink();
  const disable = useDisableLogisticsLink();
  const updateLogistics = useUpdateShowLogistics();
  const update = useUpdateShow();
  const saver = useSaver();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [edits, setEdits] = useState({}); // only what this person typed, so a save never overwrites others
  const fields = { ...show.logistics?.fields, ...edits };

  const createLink = () => saver.run(async () => {
    const res = await issue.mutateAsync({ id: show._id });
    setLink(`${window.location.origin}${res.path}`);
    return res;
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked — link is visible and selectable
    }
  };
  const changes = [...(show.logistics?.changes || [])].reverse().slice(0, 40);
  const enabled = Boolean(show.logistics?.linkEnabled);

  return (
    <Section title="Logistics (shared with artist & promoter)">
      <SaveState {...saver} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={createLink} disabled={issue.isPending} className="gap-1">
          {enabled ? <RefreshCw size={14} /> : <Link2 size={14} />}
          {enabled ? 'New link (old one stops working)' : 'Create shared link'}
        </Button>
        {enabled && (
          <Button size="sm" variant="danger" onClick={() => saver.run(() => disable.mutateAsync({ id: show._id }).then(() => setLink('')))}>
            Turn link off
          </Button>
        )}
        {enabled && !link && <span className="text-xs text-[var(--color-text-muted)]">Link active (ends …{show.logistics?.tokenHint}). Create a new one to copy it again.</span>}
      </div>
      {link && (
        <div className="flex flex-wrap items-center gap-2 p-2 rounded-[var(--radius-atomic)] border border-[var(--color-bg-border)]">
          <code className="text-xs break-all flex-1 select-all">{link}</code>
          <Button size="sm" variant="outline" onClick={copy} className="gap-1">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</Button>
          <p className="w-full text-[11px] text-[var(--color-text-muted)]">Send the same link to the artist team and the promoter. It is shown only once.</p>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <Input
          label="Lock date (later changes are flagged as last-minute)"
          type="date"
          value={toDateInput(show.logistics?.lockAt)}
          onChange={(e) => saver.run(() => update.mutateAsync({ id: show._id, data: { logisticsLockAt: e.target.value || null } }))}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {fieldKeys.map((f) => (
          <Input key={f} label={LOGISTICS_LABELS[f] || f} multiline rows={2} value={fields[f] || ''} maxLength={4000}
            onChange={(e) => setEdits((x) => ({ ...x, [f]: e.target.value }))} />
        ))}
      </div>
      <Button size="sm" onClick={() => saver.run(async () => { await updateLogistics.mutateAsync({ id: show._id, fields: edits }); setEdits({}); })} disabled={updateLogistics.isPending || !Object.keys(edits).length} className="gap-1">
        <Save size={14} /> Save logistics
      </Button>
      <div>
        <p className={labelClass}>Change log</p>
        {changes.length === 0 ? <p className="text-xs text-[var(--color-text-muted)]">No changes yet.</p> : (
          <ul className="mt-1 space-y-1 max-h-64 overflow-auto">
            {changes.map((c, i) => (
              <li key={`${c.at}-${c.field}-${i}`} className="text-xs flex flex-wrap gap-2 items-center">
                {c.late && <Badge variant="warning">Last-minute</Badge>}
                <span className="font-semibold">{c.name}</span>
                <span className="text-[var(--color-text-muted)]">({c.party})</span>
                <span>changed {LOGISTICS_LABELS[c.field] || c.field}</span>
                <span className="text-[var(--color-text-muted)]">{formatDisplayDateTime(c.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

function TechRiderSection({ show }) {
  const add = useAddTechRiderVersion();
  const update = useUpdateShow();
  const saver = useSaver();
  const versions = [...(show.techRider?.versions || [])].reverse();
  const [content, setContent] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => setContent(versions[0]?.content || ''), [show._id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Section title="Tech rider (versioned)">
      <SaveState {...saver} />
      <Input
        label="Lock date (changes after this are flagged as late)"
        type="date"
        value={toDateInput(show.techRider?.lockAt)}
        onChange={(e) => saver.run(() => update.mutateAsync({ id: show._id, data: { techRiderLockAt: e.target.value || null } }))}
      />
      <Input label="Tech rider" multiline rows={6} value={content} onChange={(e) => setContent(e.target.value)} maxLength={20000} />
      <Input label="What changed" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Added 2 extra wedges for tabla" />
      <Button size="sm" disabled={add.isPending || !content.trim()} className="gap-1"
        onClick={() => saver.run(async () => { await add.mutateAsync({ id: show._id, data: { content, note } }); setNote(''); })}>
        <Plus size={14} /> Save as new version
      </Button>
      {versions.length > 0 && (
        <ul className="space-y-1">
          {versions.map((v) => (
            <li key={v.version} className="text-xs flex flex-wrap gap-2 items-center">
              <span className="font-semibold">v{v.version}</span>
              {v.late && <Badge variant="warning">After lock</Badge>}
              <span>{v.note || 'No note'}</span>
              <span className="text-[var(--color-text-muted)]">{formatDisplayDateTime(v.createdAt)}</span>
              <button type="button" className="underline" onClick={() => setContent(v.content)}>Load</button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const EMPTY_ITEM = { date: '', approxTime: '', title: '', location: '', owner: '', deliverable: '', notes: '' };

function ItinerarySection({ show }) {
  const saveItinerary = useSaveItinerary();
  const saver = useSaver();
  const [items, setItems] = useState([]);
  useEffect(() => setItems((show.itinerary || []).map((it) => ({ ...EMPTY_ITEM, ...it, date: toDateInput(it.date) }))), [show.itinerary]);
  const setItem = (i, k) => (e) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));

  return (
    <Section
      title="Itinerary (crew + promoter)"
      action={(
        <Button size="sm" className="gap-1" disabled={saveItinerary.isPending}
          onClick={() => saver.run(() => saveItinerary.mutateAsync({ id: show._id, items: items.filter((x) => x.title.trim()).map((x) => ({ ...x, date: x.date || null })) }))}>
          <Save size={14} /> Save
        </Button>
      )}
    >
      <SaveState {...saver} />
      <p className="text-xs text-[var(--color-text-muted)]">Approximate times are fine — update them as things move. The artist and promoter see this on the shared link.</p>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="grid grid-cols-2 md:grid-cols-7 gap-2 items-end">
            <Input aria-label={`Item ${i + 1} date`} type="date" value={it.date} onChange={setItem(i, 'date')} />
            <Input aria-label={`Item ${i + 1} time`} placeholder="~10:30" value={it.approxTime} onChange={setItem(i, 'approxTime')} maxLength={40} />
            <Input aria-label={`Item ${i + 1} title`} placeholder="Soundcheck" value={it.title} onChange={setItem(i, 'title')} maxLength={200} />
            <Input aria-label={`Item ${i + 1} location`} placeholder="Where" value={it.location} onChange={setItem(i, 'location')} maxLength={300} />
            <Input aria-label={`Item ${i + 1} owner`} placeholder="Who" value={it.owner} onChange={setItem(i, 'owner')} maxLength={120} />
            <Input aria-label={`Item ${i + 1} deliverable`} placeholder="Deliverable" value={it.deliverable} onChange={setItem(i, 'deliverable')} maxLength={500} />
            <Button size="sm" variant="ghost" aria-label={`Remove item ${i + 1}`} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}><X size={14} /></Button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="outline" className="gap-1" onClick={() => setItems((xs) => [...xs, { ...EMPTY_ITEM }])}><Plus size={14} /> Add item</Button>
    </Section>
  );
}

function PostShowSection({ show, checks }) {
  const update = useUpdateShow();
  const saver = useSaver();
  return (
    <Section title="After the show">
      <SaveState {...saver} />
      <ul className="space-y-2">
        {checks.map((c) => (
          <li key={c}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(show.postShow?.[c])}
                onChange={(e) => saver.run(() => update.mutateAsync({ id: show._id, data: { postShow: { [c]: e.target.checked } } }))} />
              {POST_SHOW_LABELS[c] || c}
            </label>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default function ShowDetail({ showId, onDeleted }) {
  const { confirm } = useConfirm();
  const { data: show, isLoading, isError, error, refetch } = useShow(showId);
  const { data: meta } = useShowsMeta();
  const { data: users = [] } = useUserDirectory();
  const deleteShow = useDeleteShow();

  if (isLoading) return <DataLoading />;
  if (isError) return <QueryErrorBanner message={getQueryErrorMessage(error)} onRetry={refetch} />;
  if (!show) return null;

  const remove = async () => {
    const ok = await confirm({ title: 'Delete show?', message: `Delete "${show.title}" and its checklist, logistics and itinerary?`, confirmLabel: 'Delete', type: 'danger' });
    if (!ok) return;
    await deleteShow.mutateAsync({ id: show._id });
    onDeleted?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{show.title}</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {BRAND_LABELS[show.brand]} · {show.city || 'City TBC'} · {formatDisplayDate(show.showDate, { emptyLabel: 'Date TBC' })}
          </p>
        </div>
        <Button variant="danger" size="sm" onClick={remove} className="gap-1"><Trash2 size={14} /> Delete</Button>
      </div>
      <OverviewSection show={show} users={users} />
      <CommercialsSection show={show} threshold={meta?.videoBytePaymentThreshold ?? 50} />
      <Section title="Live show checklist" action={<ClipboardList size={16} aria-hidden />}>
        <ol>{(show.steps || []).map((step) => <StepRow key={step.key} show={show} step={step} users={users} />)}</ol>
      </Section>
      <LogisticsSection show={show} fieldKeys={meta?.logisticsFields || Object.keys(LOGISTICS_LABELS)} />
      <TechRiderSection show={show} />
      <ItinerarySection show={show} />
      <PostShowSection show={show} checks={meta?.postShowChecks || Object.keys(POST_SHOW_LABELS)} />
    </div>
  );
}
