import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  HeartPulse,
  Loader2,
  MapPin,
  Receipt,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  getParentChildById,
  type ParentPortalChild,
} from '@/features/parent/services/parent-children.service';

function getFullName(child: ParentPortalChild) {
  return `${child.firstName ?? ''} ${child.lastName ?? ''}`.trim();
}

function calculateAge(dateOfBirth: string) {
  const birthDate = new Date(dateOfBirth);
  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return Number.isFinite(age) ? age : 0;
}

function formatDate(value?: string | null) {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function ChildProfilePage() {
  const { childId } = useParams();
  const [child, setChild] = useState<ParentPortalChild | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadChild() {
      if (!childId) {
        setError('Child id is missing.');
        setLoading(false);
        return;
      }

      try {
        const response = await getParentChildById(childId);
        setChild(response.child);
      } catch (loadError) {
        console.error(loadError);
        setError('Could not load child profile.');
      } finally {
        setLoading(false);
      }
    }

    void loadChild();
  }, [childId]);

  const fullName = useMemo(() => (child ? getFullName(child) : ''), [child]);

  if (loading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 text-sm font-black text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue" />
          Loading child profile...
        </div>
      </main>
    );
  }

  if (error || !child) {
    return (
      <main className="space-y-4">
        <Link
          to="/parent/children"
          className="inline-flex items-center gap-2 text-sm font-black text-brand-blue"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Children
        </Link>

        <section className="rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-bold text-red-700">
          {error || 'Child profile was not found.'}
        </section>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <Link
        to="/parent/children"
        className="inline-flex items-center gap-2 text-sm font-black text-brand-blue dark:text-brand-yellow"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Children
      </Link>

      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-blue via-brand-blue-dark to-brand-dark p-6 text-white shadow-[0_26px_75px_rgba(0,18,155,0.24)] sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(255,212,0,0.24),transparent_30%),radial-gradient(circle_at_92%_18%,rgba(255,255,255,0.14),transparent_25%)]" />

        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[2rem] bg-brand-yellow text-brand-blue shadow-xl">
            {child.photoUrl ? (
              <img
                src={child.photoUrl}
                alt={fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound className="h-14 w-14" />
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-black uppercase tracking-[0.18em] text-brand-yellow">
              Child Profile
            </p>

            <h1 className="text-3xl font-black sm:text-4xl">{fullName}</h1>

            <p className="mt-3 text-sm font-semibold text-white/75">
              Student Code: {child.studentCode}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Badge>{calculateAge(child.dateOfBirth)} years old</Badge>
              <Badge>{child.gender ?? 'Gender not set'}</Badge>
              <Badge>{child.status}</Badge>
            </div>

            <Link
              to={`/parent/children/${child.id}/edit`}
              className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-brand-yellow px-5 text-sm font-black text-brand-blue transition hover:-translate-y-0.5 hover:bg-white"
            >
              Edit information
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <InfoCard
          icon={Trophy}
          title="Program"
          value={child.program?.name ?? child.program?.title ?? 'No program assigned'}
        />

        <InfoCard
          icon={MapPin}
          title="Branch"
          value={child.branch?.name ?? child.branch?.branchName ?? 'No branch assigned'}
        />

        <InfoCard
          icon={CalendarDays}
          title="Date of birth"
          value={formatDate(child.dateOfBirth)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Medical Notes" icon={HeartPulse}>
          <p className="text-sm font-semibold leading-7 text-muted-foreground">
            {child.medicalNotes || 'No medical notes recorded.'}
          </p>
        </Panel>

        <Panel title="Latest Subscription" icon={CreditCard}>
          {child.subscriptions?.[0] ? (
            <div className="space-y-2 text-sm font-semibold text-muted-foreground">
              <p>Status: {child.subscriptions[0].status}</p>
              <p>Start: {formatDate(child.subscriptions[0].startDate)}</p>
              <p>End: {formatDate(child.subscriptions[0].endDate)}</p>
            </div>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">
              No subscription records yet.
            </p>
          )}
        </Panel>

        <Panel title="Invoices" icon={Receipt}>
          {child.invoices?.length ? (
            <div className="space-y-3">
              {child.invoices.slice(0, 5).map((invoice) => (
                <div
                  key={invoice.id}
                  className="rounded-2xl bg-secondary/60 p-3 text-sm font-semibold text-muted-foreground"
                >
                  <p className="font-black text-foreground">
                    {invoice.invoiceNumber}
                  </p>
                  <p>Status: {invoice.status}</p>
                  <p>Due: {formatDate(invoice.dueDate)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">
              No invoices yet.
            </p>
          )}
        </Panel>

        <Panel title="Payments" icon={CreditCard}>
          {child.payments?.length ? (
            <div className="space-y-3">
              {child.payments.slice(0, 5).map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-2xl bg-secondary/60 p-3 text-sm font-semibold text-muted-foreground"
                >
                  <p>Status: {payment.status}</p>
                  <p>
                    Amount: {payment.amount} {payment.currency ?? 'AED'}
                  </p>
                  <p>Paid at: {formatDate(payment.paidAt)}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">
              No payments yet.
            </p>
          )}
        </Panel>
      </section>
    </main>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-white/10 px-4 py-2 text-xs font-black text-white ring-1 ring-white/15">
      {children}
    </span>
  );
}

function InfoCard({
  icon: Icon,
  title,
  value,
}: {
  icon: typeof Trophy;
  title: string;
  value: string;
}) {
  return (
    <article className="rounded-[2rem] border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue dark:bg-brand-yellow/10 dark:text-brand-yellow">
        <Icon className="h-6 w-6" />
      </div>

      <p className="text-xs font-black uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>

      <h3 className="mt-2 text-lg font-black">{value}</h3>
    </article>
  );
}

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Trophy;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-border bg-card p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue dark:bg-brand-yellow/10 dark:text-brand-yellow">
          <Icon className="h-5 w-5" />
        </div>

        <h2 className="text-lg font-black">{title}</h2>
      </div>

      {children}
    </section>
  );
}
