import React, { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { useOrgPath } from '../../hooks/useOrgPath';
import { useAuth } from '../../contexts/AuthContext';
import { useOrgOptional } from '../../contexts/OrgContext';
import { orgQueryKey } from '../../lib/orgQuery';

const fetchOnboarding = async (tenantId) => {
  const { data } = await axios.get(`/api/tenants/${tenantId}/unlocks`, { withCredentials: true });
  return data;
};

function sortStepsIncompleteFirst(steps, completed) {
  return [...steps].sort((a, b) => {
    const aDone = completed.has(a.id);
    const bDone = completed.has(b.id);
    if (aDone === bDone) return 0;
    return aDone ? 1 : -1;
  });
}

export default function OrgOnboardingChecklist({
  defaultExpanded = false,
  optimisticCompletedSteps = [],
}) {
  const { user } = useAuth();
  const org = useOrgOptional();
  const tenantId = org?.activeTenantId || user?.activeTenantId || user?.tenantId;
  const queryClient = useQueryClient();
  const toOrg = useOrgPath();

  const orgOnboarding = org?.onboarding;
  const useOrgBootstrap = Boolean(org?.isReady && orgOnboarding);

  const { data: tenantData } = useQuery({
    queryKey: org?.orgSlug
      ? orgQueryKey(org.orgSlug, 'onboarding')
      : ['tenantOnboarding', tenantId],
    queryFn: () => fetchOnboarding(tenantId),
    enabled: Boolean(tenantId) && !useOrgBootstrap,
    staleTime: 60_000,
  });

  const checklistData = useOrgBootstrap ? orgOnboarding : tenantData;

  const dismissMutation = useMutation({
    mutationFn: () => axios.patch(
      `/api/tenants/${tenantId}/onboarding`,
      { dismissChecklist: true },
      { withCredentials: true },
    ),
    onSuccess: ({ data }) => {
      const key = org?.orgSlug
        ? orgQueryKey(org.orgSlug, 'onboarding')
        : ['tenantOnboarding', tenantId];
      queryClient.setQueryData(key, (current) => ({
        ...current,
        ...data,
      }));
      org?.invalidate?.();
    },
  });

  const steps = checklistData?.checklistSteps || [];
  const progress = checklistData?.onboardingProgress;
  const completed = new Set([
    ...(progress?.completedSteps || []),
    ...optimisticCompletedSteps,
  ]);
  const sortedSteps = useMemo(
    () => sortStepsIncompleteFirst(steps, completed),
    [steps, completed],
  );

  const totalCount = checklistData?.totalCount ?? steps.length;
  const completedCount = checklistData?.completedCount ?? steps.filter((s) => completed.has(s.id)).length;
  const percent = checklistData?.percent ?? (totalCount ? Math.round((completedCount / totalCount) * 100) : 0);
  const allDone = totalCount > 0 && completedCount >= totalCount;

  if (!tenantId || !checklistData || !checklistData.checklistVisible || allDone || steps.length === 0) return null;

  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const nextStep = sortedSteps.find((step) => !completed.has(step.id));

  return (
    <section
      aria-label="Set up CoreKnot"
      data-tour="setup-checklist"
      className={`rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-surface)] px-4 py-3 ${defaultExpanded ? 'ring-2 ring-[var(--color-action-primary)]/25' : ''}`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex items-center gap-3 lg:w-64 lg:shrink-0">
          <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0 -rotate-90" aria-hidden>
            <circle cx="20" cy="20" r={radius} fill="none" strokeWidth="3.5" className="stroke-[var(--color-border)]" />
            <circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="stroke-[var(--color-action-primary)] transition-[stroke-dashoffset] duration-700"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - percent / 100)}
            />
          </svg>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">Set up CoreKnot</p>
            <p className="tm-data-meta text-[var(--color-text-muted)]">
              {completedCount} of {totalCount} done
              {nextStep ? ` · next: ${nextStep.label.toLowerCase()}` : ''}
            </p>
          </div>
        </div>
        <ol className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {sortedSteps.map((step) => {
            const done = completed.has(step.id);
            const isNext = step.id === nextStep?.id;
            return (
              <li key={step.id}>
                <Link
                  to={toOrg(step.path || '/dashboard')}
                  title={step.why || undefined}
                  aria-label={`${step.label}${done ? ' (done)' : ''}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action-primary)] ${
                    done
                      ? 'border-transparent text-[var(--color-text-muted)] line-through'
                      : isNext
                        ? 'border-[var(--color-action-primary)] text-[var(--color-text-primary)] hover:bg-[color-mix(in_srgb,var(--color-action-primary)_12%,transparent)]'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-action-primary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {done
                    ? <CheckCircle2 size={13} className="text-[var(--color-action-primary)]" aria-hidden />
                    : <Circle size={13} aria-hidden />}
                  {step.label}
                  {isNext && <ArrowRight size={12} aria-hidden />}
                </Link>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => dismissMutation.mutate()}
          className="self-start text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] lg:self-center"
        >
          Hide
        </button>
      </div>
    </section>
  );
}
