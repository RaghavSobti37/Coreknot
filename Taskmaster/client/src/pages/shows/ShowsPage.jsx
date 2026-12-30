import React, { useMemo, useState } from 'react';
import { Plus, Ticket, Palette, ArrowLeft } from 'lucide-react';
import { Button, Card, Input, Badge, DataLoading } from '../../components/ui';
import { ModalShell, ModalHeader, ModalBody, ModalFooter } from '../../components/ui/modals';
import QueryErrorBanner, { getQueryErrorMessage } from '../../components/ui/QueryErrorBanner';
import { useShows, useCreateShow } from '../../hooks/useTaskmasterQueries';
import { formatDisplayDate } from '../../utils/dateDisplay';
import { STATUS_LABELS, STATUS_BADGE, BRAND_LABELS, apiErrorMessage } from './showLabels';
import ShowDetail from './ShowDetail';
import BrandGuidesPanel from './BrandGuidesPanel';

const EMPTY_FORM = { title: '', brand: 'sadhu_tiwari_live', city: '', venue: '', showDate: '', promoterName: '' };

function stepProgress(show) {
  const steps = show.steps || [];
  if (!steps.length) return { done: 0, total: 9 };
  return { done: steps.filter((s) => s.status === 'done').length, total: steps.length };
}

function NewShowModal({ isOpen, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const createShow = useCreateShow();
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const close = () => {
    setForm(EMPTY_FORM);
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const show = await createShow.mutateAsync({
        data: {
          title: form.title,
          brand: form.brand,
          city: form.city,
          venue: form.venue,
          showDate: form.showDate || null,
          promoter: { name: form.promoterName },
        },
      });
      setForm(EMPTY_FORM);
      onCreated(show._id);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not create the show'));
    }
  };

  return (
    <ModalShell isOpen={isOpen} onClose={close} size="md">
      <ModalHeader title="New show" icon={Ticket} onClose={close} />
      <form onSubmit={submit}>
        <ModalBody className="space-y-4">
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <Input label="Show name" value={form.title} onChange={set('title')} required maxLength={200} placeholder="Sadhu Tiwari Live — Pune" />
          <div className="space-y-1">
            <label htmlFor="new-show-brand" className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block">Show type</label>
            <select
              id="new-show-brand"
              value={form.brand}
              onChange={set('brand')}
              className="w-full px-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-bg-border)] rounded-[var(--radius-atomic)] text-sm"
            >
              {Object.entries(BRAND_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="City" value={form.city} onChange={set('city')} maxLength={120} />
            <Input label="Show date" type="date" value={form.showDate} onChange={set('showDate')} />
          </div>
          <Input label="Venue" value={form.venue} onChange={set('venue')} maxLength={300} />
          <Input label="Promoter" value={form.promoterName} onChange={set('promoterName')} maxLength={120} />
          <p className="text-[11px] text-[var(--color-text-muted)]">
            The 9-step live show checklist is added automatically. You can fill commercials, logistics and the itinerary next.
          </p>
        </ModalBody>
        <ModalFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
          <Button type="submit" disabled={createShow.isPending || !form.title.trim()} className="gap-2">
            <Plus size={16} /> Create show
          </Button>
        </ModalFooter>
      </form>
    </ModalShell>
  );
}

export default function ShowsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [view, setView] = useState('shows');
  const filters = useMemo(() => (statusFilter ? { status: statusFilter } : {}), [statusFilter]);
  const { data: shows = [], isLoading, isError, error, refetch } = useShows(filters);

  if (selectedId) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => setSelectedId(null)} className="gap-2">
          <ArrowLeft size={16} /> All shows
        </Button>
        <ShowDetail key={selectedId} showId={selectedId} onDeleted={() => setSelectedId(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Shows view">
          <Button variant={view === 'shows' ? 'primary' : 'ghost'} role="tab" aria-selected={view === 'shows'} onClick={() => setView('shows')} className="gap-2">
            <Ticket size={16} /> Shows
          </Button>
          <Button variant={view === 'brands' ? 'primary' : 'ghost'} role="tab" aria-selected={view === 'brands'} onClick={() => setView('brands')} className="gap-2">
            <Palette size={16} /> Brand guides
          </Button>
        </div>
        {view === 'shows' && (
          <div className="flex items-center gap-2">
            <label htmlFor="shows-status-filter" className="sr-only">Filter by status</label>
            <select
              id="shows-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-bg-border)] rounded-[var(--radius-atomic)] text-sm"
            >
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <Button onClick={() => setShowNew(true)} className="gap-2"><Plus size={16} /> New show</Button>
          </div>
        )}
      </div>

      {view === 'brands' ? <BrandGuidesPanel /> : (
        <>
          {isError && <QueryErrorBanner message={getQueryErrorMessage(error)} onRetry={refetch} />}
          {isLoading ? <DataLoading /> : null}
          {!isLoading && !isError && shows.length === 0 && (
            <Card className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold">No shows yet</p>
              <p className="text-sm text-[var(--color-text-muted)]">Create a show to get the 9-step checklist, a shared logistics link for the artist and promoter, and an itinerary.</p>
              <Button onClick={() => setShowNew(true)} className="gap-2 mx-auto"><Plus size={16} /> New show</Button>
            </Card>
          )}
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {shows.map((show) => {
              const { done, total } = stepProgress(show);
              return (
                <li key={show._id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(show._id)}
                    className="w-full text-left p-4 rounded-[var(--radius-atomic)] border border-[var(--color-bg-border)] bg-[var(--color-bg-secondary)] hover:border-[var(--color-action-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-action-primary)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm leading-snug">{show.title}</p>
                      <Badge variant={STATUS_BADGE[show.status] || 'info'}>{STATUS_LABELS[show.status] || show.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {BRAND_LABELS[show.brand] || 'Show'} · {show.city || 'City TBC'} · {formatDisplayDate(show.showDate, { emptyLabel: 'Date TBC' })}
                    </p>
                    <div className="mt-3 flex items-center gap-2" aria-label={`${done} of ${total} steps done`}>
                      <div className="h-1.5 flex-1 rounded-full bg-[var(--color-bg-border)] overflow-hidden">
                        <div className="h-full bg-[var(--color-action-primary)]" style={{ width: `${Math.round((done / total) * 100)}%` }} />
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">{done}/{total}</span>
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
                      Paid {show.paymentPercent || 0}%{show.videoByte?.unlocked ? ' · video byte unlocked' : ''}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <NewShowModal
        isOpen={showNew}
        onClose={() => setShowNew(false)}
        onCreated={(id) => { setShowNew(false); setSelectedId(id); }}
      />
    </div>
  );
}
