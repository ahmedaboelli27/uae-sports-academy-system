import {
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RefreshCcw,
  ShieldCheck,
  Trophy,
  UserRound,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  approveCoachRequest,
  getCoachRequests,
  rejectCoachRequest,
  type CoachRequestDto,
} from '../services/coach-requests.service';

function getFullName(request: CoachRequestDto) {
  return `${request.firstName ?? ''} ${request.lastName ?? ''}`.trim();
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export default function CoachRequestsPage() {
  const [requests, setRequests] = useState<CoachRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadRequests() {
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const data = await getCoachRequests();
      setRequests(data);
    } catch (loadError) {
      console.error(loadError);
      setError('Could not load coach requests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRequests();
  }, []);

  async function handleApprove(userId: string) {
    setWorkingId(userId);
    setError('');
    setMessage('');

    try {
      await approveCoachRequest(userId);
      setMessage('Coach request approved successfully.');
      await loadRequests();
    } catch (approveError) {
      console.error(approveError);
      setError('Could not approve coach request.');
    } finally {
      setWorkingId('');
    }
  }

  async function handleReject(userId: string) {
    setWorkingId(userId);
    setError('');
    setMessage('');

    try {
      await rejectCoachRequest(userId);
      setMessage('Coach request rejected successfully.');
      await loadRequests();
    } catch (rejectError) {
      console.error(rejectError);
      setError('Could not reject coach request.');
    } finally {
      setWorkingId('');
    }
  }

  return (
    <main className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-blue via-brand-blue-dark to-brand-dark p-6 text-white shadow-[0_26px_75px_rgba(0,18,155,0.24)] sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(255,212,0,0.24),transparent_30%),radial-gradient(circle_at_92%_18%,rgba(255,255,255,0.14),transparent_25%)]" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-brand-yellow ring-1 ring-white/10">
              <ShieldCheck className="h-4 w-4" />
              Admin Review
            </p>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Coach Registration Requests
            </h1>

            <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/70">
              Review pending coach accounts. Approval creates a real coach profile and activates login access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadRequests()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-black text-brand-blue shadow-[0_16px_35px_rgba(255,212,0,0.25)] transition hover:-translate-y-0.5 hover:bg-white"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </section>

      {error ? (
        <section className="rounded-3xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </section>
      ) : null}

      {message ? (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {message}
        </section>
      ) : null}

      {loading ? (
        <section className="flex min-h-[30vh] items-center justify-center">
          <div className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 text-sm font-black text-muted-foreground shadow-sm">
            <Loader2 className="h-5 w-5 animate-spin text-brand-blue dark:text-brand-yellow" />
            Loading coach requests...
          </div>
        </section>
      ) : (
        <section className="grid gap-4">
          {requests.map((request) => (
            <article
              key={request.id}
              className="rounded-[2rem] border border-border bg-card p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg sm:p-6"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blue text-white dark:bg-brand-yellow dark:text-brand-blue">
                    <Trophy className="h-7 w-7" />
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-black">
                      {getFullName(request)}
                    </h2>

                    <div className="mt-3 grid gap-2 text-sm font-bold text-muted-foreground sm:grid-cols-2">
                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        {request.email}
                      </span>

                      <span className="inline-flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        {request.phone ?? 'No phone'}
                      </span>

                      <span className="inline-flex items-center gap-2">
                        <UserRound className="h-4 w-4" />
                        {request.roleCode} · {request.status}
                      </span>

                      <span>Requested: {formatDate(request.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleApprove(request.id)}
                    disabled={workingId === request.id}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-emerald-700 disabled:opacity-70"
                  >
                    {workingId === request.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleReject(request.id)}
                    disabled={workingId === request.id}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-red-600 px-4 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-red-700 disabled:opacity-70"
                  >
                    {workingId === request.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))}

          {requests.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-border bg-card p-8 text-center text-sm font-bold text-muted-foreground">
              No pending coach requests.
            </div>
          ) : null}
        </section>
      )}
    </main>
  );
}
