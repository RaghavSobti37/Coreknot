import React from 'react';
import { Link } from 'react-router-dom';
import { useOrgPath } from '../../hooks/useOrgPath';

/**
 * The one empty state for home-page widgets: muted icon, one plain sentence, optional next step.
 * Keeps every "nothing here" message the same size, colour and tone.
 */
export default function WidgetEmpty({ icon: Icon, children, actionLabel, actionTo, className = '' }) {
  const toOrg = useOrgPath();
  return (
    <div className={`flex h-full min-h-[88px] flex-col items-center justify-center gap-1.5 px-4 py-5 text-center ${className}`}>
      {Icon && <Icon size={18} strokeWidth={1.75} className="text-[var(--color-text-muted)] opacity-70" aria-hidden />}
      <p className="text-xs text-[var(--color-text-muted)]">{children}</p>
      {actionLabel && actionTo && (
        <Link
          to={toOrg(actionTo)}
          className="text-xs font-medium text-[var(--color-action-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action-primary)] rounded"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
