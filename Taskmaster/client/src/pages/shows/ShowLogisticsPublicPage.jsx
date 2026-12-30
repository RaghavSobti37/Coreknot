import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { formatDisplayDate, formatDisplayDateTime } from '../../utils/dateDisplay';
import { LOGISTICS_LABELS } from './showLabels';

const inputClass = 'w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-slate-900 text-sm focus:outline focus:outline-2 focus:outline-slate-900';

/**
 * Public page (no login) — the artist team and the promoter both fill logistics on the same link.
 * Last-minute add-ons are expected: every change is logged and the artist manager is notified.
 */
export default function ShowLogisticsPublicPage() {
  const { token } = useParams();
  const [show, setShow] = useState(null);
  const [edits, setEdits] = useState({}); // only what this person typed, so a save never overwrites the other side
  const fields = { ...show?.fields, ...edits };
  const [party, setParty] = useState('artist');
  const [name, setName] = useState('');
  const [status, setStatus] = useState({ loading: true, error: '', saved: '' });

  useEffect(() => {
    let cancelled = false;
    axios.get(`/api/public/shows/logistics/${encodeURIComponent(token || '')}`, { withCredentials: false })
      .then((res) => {
        if (cancelled) return;
        setShow(res.data);
        setStatus({ loading: false, error: '', saved: '' });
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus({ loading: false, error: err?.response?.data?.error || 'This link could not be opened.', saved: '' });
      });
    return () => { cancelled = true; };
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    setStatus((s) => ({ ...s, error: '', saved: '' }));
    try {
      const res = await axios.post(
        `/api/public/shows/logistics/${encodeURIComponent(token || '')}`,
        { party, name, fields: edits },
        { withCredentials: false },
      );
      setShow(res.data.show);
      setEdits({});
      const msg = res.data.changed
        ? `Saved ${res.data.changed} change${res.data.changed === 1 ? '' : 's'}${res.data.late ? ' (flagged as last-minute — the team has been told)' : ''}.`
        : 'Nothing changed.';
      setStatus({ loading: false, error: '', saved: msg });
    } catch (err) {
      setStatus({ loading: false, error: err?.response?.data?.error || 'Could not save. Try again.', saved: '' });
    }
  };

  if (status.loading) return <main className="min-h-screen grid place-items-center bg-slate-50 text-slate-700"><p>Loading…</p></main>;
  if (!show) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-50 p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="text-lg font-bold text-slate-900">Link not available</h1>
          <p className="text-sm text-slate-600">{status.error} Ask the artist manager for a new link.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{show.brand}</p>
          <h1 className="text-2xl font-bold">{show.title}</h1>
          <p className="text-sm text-slate-600">
            {[show.venue, show.city].filter(Boolean).join(', ') || 'Venue TBC'} · {formatDisplayDate(show.showDate, { emptyLabel: 'Date TBC' })}
          </p>
          <p className="text-sm text-slate-600">
            Artist team and promoter share this page. Fill what you know now and come back to update it — changes are saved with your name.
            {show.lockAt ? ` Details are due by ${formatDisplayDate(show.lockAt)}; later changes are flagged as last-minute.` : ''}
          </p>
        </header>

        <form onSubmit={submit} className="space-y-4 bg-white rounded-lg border border-slate-200 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lg-party" className="block text-xs font-semibold text-slate-700 mb-1">I am from</label>
              <select id="lg-party" className={inputClass} value={party} onChange={(e) => setParty(e.target.value)}>
                <option value="artist">The artist / band team</option>
                <option value="promoter">The promoter / organiser</option>
              </select>
            </div>
            <div>
              <label htmlFor="lg-name" className="block text-xs font-semibold text-slate-700 mb-1">Your name</label>
              <input id="lg-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" />
            </div>
          </div>
          {(show.fieldKeys || Object.keys(LOGISTICS_LABELS)).map((f) => (
            <div key={f}>
              <label htmlFor={`lg-${f}`} className="block text-xs font-semibold text-slate-700 mb-1">{LOGISTICS_LABELS[f] || f}</label>
              <textarea id={`lg-${f}`} rows={2} className={inputClass} maxLength={4000} value={fields[f] || ''}
                onChange={(e) => setEdits((x) => ({ ...x, [f]: e.target.value }))} />
            </div>
          ))}
          {status.error && <p role="alert" className="text-sm text-red-700">{status.error}</p>}
          {status.saved && <p role="status" className="text-sm text-emerald-700">{status.saved}</p>}
          <button type="submit" disabled={!name.trim() || !Object.keys(edits).length} className="px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-semibold disabled:opacity-50">
            Save details
          </button>
        </form>

        {show.itinerary?.length > 0 && (
          <section className="bg-white rounded-lg border border-slate-200 p-4 space-y-2">
            <h2 className="text-sm font-bold">Itinerary (approximate times)</h2>
            <ul className="divide-y divide-slate-100">
              {show.itinerary.map((it, i) => (
                <li key={i} className="py-2 text-sm">
                  <span className="font-semibold">{[formatDisplayDate(it.date, { emptyLabel: '' }), it.approxTime].filter(Boolean).join(' ')}</span>{' '}
                  {it.title}{it.location ? ` — ${it.location}` : ''}{it.owner ? ` (${it.owner})` : ''}
                  {it.deliverable && <p className="text-xs text-slate-600">Deliverable: {it.deliverable}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {show.techRider && (
          <section className="bg-white rounded-lg border border-slate-200 p-4 space-y-2">
            <h2 className="text-sm font-bold">Tech rider (v{show.techRider.version})</h2>
            <pre className="whitespace-pre-wrap text-sm font-sans">{show.techRider.content}</pre>
          </section>
        )}

        {show.recentChanges?.length > 0 && (
          <section className="space-y-1">
            <h2 className="text-sm font-bold">Recent updates</h2>
            <ul className="text-xs text-slate-600 space-y-1">
              {show.recentChanges.map((c, i) => (
                <li key={i}>{c.late ? '⚠ ' : ''}{c.name} ({c.party}) updated {LOGISTICS_LABELS[c.field] || c.field} · {formatDisplayDateTime(c.at)}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
