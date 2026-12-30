import React, { useEffect, useState } from 'react';
import { Save, Plus, X } from 'lucide-react';
import { Button, Card, Input, DataLoading } from '../../components/ui';
import QueryErrorBanner, { getQueryErrorMessage } from '../../components/ui/QueryErrorBanner';
import { useShowBrandGuides, useSaveShowBrandGuide } from '../../hooks/useTaskmasterQueries';
import { apiErrorMessage } from './showLabels';

const labelClass = 'text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block';

function LinkList({ label, items, onChange }) {
  return (
    <div className="space-y-2">
      <p className={labelClass}>{label}</p>
      {items.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2 items-end">
          <Input aria-label={`${label} ${i + 1} label`} placeholder="Label" value={l.label} maxLength={120}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <Input aria-label={`${label} ${i + 1} link`} placeholder="https://drive.google.com/..." value={l.url} maxLength={1000}
            onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
          <Button size="sm" variant="ghost" aria-label={`Remove ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><X size={14} /></Button>
        </div>
      ))}
      <Button size="sm" variant="outline" className="gap-1" onClick={() => onChange([...items, { label: '', url: '' }])}><Plus size={14} /> Add link</Button>
    </div>
  );
}

function BrandGuideCard({ guide }) {
  const save = useSaveShowBrandGuide();
  const [d, setD] = useState({});
  const [msg, setMsg] = useState({ error: '', saved: false });
  useEffect(() => {
    setD({
      approverName: guide.approverName || '',
      approverContact: guide.approverContact || '',
      logoUrl: guide.logoUrl || '',
      guidelines: guide.guidelines || '',
      audioTechRider: guide.audioTechRider || '',
      placementExamples: guide.placementExamples || [],
      assetLinks: guide.assetLinks || [],
    });
  }, [guide]);
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));
  const submit = async () => {
    setMsg({ error: '', saved: false });
    try {
      await save.mutateAsync({ brand: guide.brand, data: d });
      setMsg({ error: '', saved: true });
    } catch (err) {
      setMsg({ error: apiErrorMessage(err), saved: false });
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{guide.label}</h3>
        <Button size="sm" onClick={submit} disabled={save.isPending} className="gap-1"><Save size={14} /> Save</Button>
      </div>
      {msg.error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{msg.error}</p>}
      {msg.saved && <p className="text-xs text-[var(--color-text-muted)]" aria-live="polite">Saved</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Input label="Approving contact" value={d.approverName || ''} onChange={set('approverName')} maxLength={120} hint="Directs the client's team on publicity creatives" />
        <Input label="Approver phone / email" value={d.approverContact || ''} onChange={set('approverContact')} maxLength={200} />
        <Input label="Logo file link" value={d.logoUrl || ''} onChange={set('logoUrl')} maxLength={1000} placeholder="https://" />
      </div>
      <Input label="Brand guidelines (artist & logo placement, do's and don'ts)" multiline rows={4} value={d.guidelines || ''} onChange={set('guidelines')} maxLength={10000} />
      <LinkList label="Placement examples" items={d.placementExamples || []} onChange={(v) => setD((x) => ({ ...x, placementExamples: v }))} />
      <LinkList label="Hi-res photos & past footage for clients" items={d.assetLinks || []} onChange={(v) => setD((x) => ({ ...x, assetLinks: v }))} />
      <Input label="Standard audio tech rider" multiline rows={4} value={d.audioTechRider || ''} onChange={set('audioTechRider')} maxLength={20000} hint="Default rider for this show type; each show keeps its own versions." />
    </Card>
  );
}

export default function BrandGuidesPanel() {
  const { data: guides = [], isLoading, isError, error, refetch } = useShowBrandGuides();
  if (isLoading) return <DataLoading />;
  if (isError) return <QueryErrorBanner message={getQueryErrorMessage(error)} onRetry={refetch} />;
  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--color-text-muted)]">
        One kit per show type. Share the approver, guidelines and asset links with each client so their publicity matches.
      </p>
      {guides.filter((g) => g.brand !== 'other').map((g) => <BrandGuideCard key={g.brand} guide={g} />)}
    </div>
  );
}
