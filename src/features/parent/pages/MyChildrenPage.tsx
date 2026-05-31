import {
  AlertTriangle,
  CalendarCheck,
  Eye,
  Loader2,
  MessageSquare,
  RefreshCcw,
  Search,
  UserRound,
  Users,
  WalletCards,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getParentChildren,
  type ParentPortalChild,
} from '@/features/parent/services/parent-children.service';

function calculateAge(dateOfBirth: string) {
  const birthDate = new Date(dateOfBirth);
  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }

  return Number.isFinite(age) ? age : 0;
}

function fullName(child: ParentPortalChild) {
  return `${child.firstName ?? ''} ${child.lastName ?? ''}`.trim();
}

function getProgramName(child: ParentPortalChild) {
  return child.program?.name ?? child.program?.title ?? 'No program assigned';
}

function getBranchName(child: ParentPortalChild) {
  return child.branch?.name ?? child.branch?.branchName ?? 'No branch assigned';
}

function getLatestSubscription(child: ParentPortalChild) {
  return child.subscriptions?.[0] ?? null;
}

function getOutstandingAmount(child: ParentPortalChild) {
  return (child.invoices ?? [])
    .filter((invoice) => String(invoice.status).toLowerCase() !== 'paid')
    .reduce((total, invoice) => {
      const amount = Number(invoice.totalAmount ?? invoice.amount ?? 0);
      return total + (Number.isFinite(amount) ? amount : 0);
    }, 0);
}

function formatCurrency(value: number) {
  return `${value.toLocaleString('en-AE')} AED`;
}

export default function MyChildrenPage() {
  const [children, setChildren] = useState<ParentPortalChild[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  async function loadChildren() {
    setLoading(true);
    setError('');

    try {
      const result = await getParentChildren();
      setChildren(result.children ?? []);
    } catch (loadError) {
      console.error(loadError);
      setError('Could not load children from the database.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadChildren();
  }, []);

  const filteredChildren = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return children;

    return children.filter((child) => {
      return (
        fullName(child).toLowerCase().includes(search) ||
        child.studentCode.toLowerCase().includes(search) ||
        getProgramName(child).toLowerCase().includes(search) ||
        getBranchName(child).toLowerCase().includes(search)
      );
    });
  }, [children, searchTerm]);

  const summary = useMemo(() => {
    const activeChildren = children.filter(
      (child) => String(child.status).toLowerCase() === 'active',
    ).length;

    const outstandingAmount = children.reduce(
      (total, child) => total + getOutstandingAmount(child),
      0,
    );

    const expiringSoon = children.filter((child) => {
      const subscription = getLatestSubscription(child);
      return String(subscription?.status ?? '').toLowerCase().includes('expiring');
    }).length;

    return {
      total: children.length,
      activeChildren,
      outstandingAmount,
      expiringSoon,
    };
  }, [children]);

  if (loading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 text-sm font-black text-muted-foreground shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue dark:text-brand-yellow" />
          Loading children from database...
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-8">
      <section className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-brand-blue via-brand-blue-dark to-brand-dark p-6 text-white shadow-[0_30px_90px_rgba(0,18,155,0.28)] sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,212,0,0.26),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.14),transparent_34%)]" />

        <div className="relative z-10 grid gap-8 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-yellow px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-brand-blue shadow-[0_14px_35px_rgba(255,212,0,0.26)]">
              <Users className="h-4 w-4" />
              Family Profiles
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
              My Children
            </h1>

            <p className="mt-4 max-w-3xl text-sm leading-7 text-white/75 sm:text-base">
              Children are now loaded from the real database and linked to the current parent account.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/parent/messages"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-black text-brand-blue shadow-[0_18px_35px_rgba(255,212,0,0.25)] transition hover:-translate-y-0.5 hover:bg-white"
              >
                <MessageSquare className="h-4 w-4" />
                Contact Academy
              </Link>

              <button
                type="button"
                onClick={() => void loadChildren()}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-sm font-black text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
              >
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <HeroMetric icon={Users} label="Children" value={`${summary.total}`} />
            <HeroMetric icon={CalendarCheck} label="Active" value={`${summary.activeChildren}`} />
            <HeroMetric icon={AlertTriangle} label="Expiring Soon" value={`${summary.expiringSoon}`} />
            <HeroMetric icon={WalletCards} label="Outstanding" value={formatCurrency(summary.outstandingAmount)} />
          </div>
        </div>
      </section>

      {error ? (
        <section className="rounded-3xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </section>
      ) : null}

      <section className="rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black">
              <Search className="h-5 w-5 text-brand-blue dark:text-brand-yellow" />
              Children Directory
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Search children loaded from the database.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />

          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search child, code, program, branch..."
            className="h-12 w-full rounded-2xl border border-border bg-background px-4 ps-12 text-sm font-semibold outline-none transition placeholder:text-muted-foreground/70 focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:focus:border-brand-yellow dark:focus:ring-brand-yellow/10"
          />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {filteredChildren.map((child) => {
          const subscription = getLatestSubscription(child);
          const outstanding = getOutstandingAmount(child);

          return (
            <article
              key={child.id}
              className="rounded-[2rem] border border-border bg-card p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-blue text-white dark:bg-brand-yellow dark:text-brand-blue">
                    <UserRound className="h-6 w-6" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-black">{fullName(child)}</h3>
                    <p className="mt-1 text-xs font-bold text-muted-foreground">
                      {child.studentCode} · {calculateAge(child.dateOfBirth)} years
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-black capitalize text-muted-foreground">
                  {String(child.status).toLowerCase()}
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Info label="Program" value={getProgramName(child)} />
                <Info label="Branch" value={getBranchName(child)} />
                <Info
                  label="Subscription"
                  value={subscription ? String(subscription.status).toLowerCase() : 'No subscription'}
                />
                <Info label="Outstanding" value={formatCurrency(outstanding)} />
              </div>

              {child.medicalNotes ? (
                <div className="mt-4 rounded-2xl bg-yellow-50 p-3 text-xs font-bold text-yellow-800 dark:bg-yellow-500/10 dark:text-yellow-300">
                  Medical notes: {child.medicalNotes}
                </div>
              ) : null}

              <div className="mt-5 flex justify-end">
                <Link
                  to={`/parent/children/${child.id}`}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-blue px-4 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-brand-blue-dark dark:bg-brand-yellow dark:text-brand-blue"
                >
                  <Eye className="h-4 w-4" />
                  View profile
                </Link>
              </div>
            </article>
          );
        })}

        {filteredChildren.length === 0 ? (
          <div className="rounded-[2rem] border border-dashed border-border bg-card p-8 text-center text-sm font-bold text-muted-foreground lg:col-span-2">
            No children found for this parent account.
          </div>
        ) : null}
      </section>
    </main>
  );
}

function HeroMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <article className="rounded-[1.75rem] bg-white/10 p-4 shadow-xl ring-1 ring-white/10 backdrop-blur-xl">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-yellow text-brand-blue">
        <Icon className="h-5 w-5" />
      </div>

      <p className="text-xs font-black uppercase tracking-[0.15em] text-white/55">
        {label}
      </p>

      <h3 className="mt-2 text-xl font-black text-white">{value}</h3>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-secondary/60 p-3">
      <p className="text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 line-clamp-1 text-sm font-black">{value}</p>
    </div>
  );
}
