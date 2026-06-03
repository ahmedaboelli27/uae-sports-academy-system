import {
  Baby,
  CheckCircle2,
  Clock3,
  Loader2,
  Mail,
  Phone,
  RefreshCcw,
  UserRound,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  approveChildRegistrationRequest,
  getChildRegistrationRequests,
  rejectChildRegistrationRequest,
  type ChildRegistrationRequestDto,
} from '@/features/child-registration-requests/services/child-registration-requests.service';

function getChildName(request: ChildRegistrationRequestDto) {
  return `${request.firstName ?? ''} ${request.lastName ?? ''}`.trim();
}

function getParentName(request: ChildRegistrationRequestDto) {
  const user = request.parent?.user;
  return `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Unknown parent';
}

function getBranchName(request: ChildRegistrationRequestDto) {
  return request.branch?.name ?? request.branch?.branchName ?? 'Not selected';
}

function getProgramName(request: ChildRegistrationRequestDto) {
  return request.program?.name ?? request.program?.title ?? 'Not selected';
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function ChildRegistrationRequestsPage() {
  const [requests, setRequests] = useState<ChildRegistrationRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadRequests() {
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const data = await getChildRegistrationRequests();
      setRequests(data);
    } catch (loadError) {
      console.error(loadError);
      setError('Could not load child registration requests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRequests();
  }, []);

  async function handleApprove(id: string) {
    setWorkingId(id);
    setError('');
    setMessage('');

    try {
      await approveChildRegistrationRequest(id);
      setMessage('Child registration request approved successfully.');
      await loadRequests();
    } catch (approveError) {
      console.error(approveError);
      setError('Could not approve child registration request.');
    } finally {
      setWorkingId('');
    }
  }

  async function handleReject(id: string) {
    setWorkingId(id);
    setError('');
    setMessage('');

    try {
      await rejectChildRegistrationRequest(id);
      setMessage('Child registration request rejected successfully.');
      await loadRequests();
    } catch (rejectError) {
      console.error(rejectError);
      setError('Could not reject child registration request.');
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
              <Clock3 className="h-4 w-4" />
              Admin Review
            </p>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Child Registration Requests
            </h1>

            <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/70">
              Review child registration requests submitted by parents. Approval creates a real student record.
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
            Loading child requests...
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
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-blue text-white dark:bg-brand-yellow dark:text-brand-blue">
                    {request.photoUrl ? (
                      <img
                        src={request.photoUrl}
                        alt={getChildName(request)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Baby className="h-8 w-8" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-black">
                      {getChildName(request)}
                    </h2>

                    <div className="mt-3 grid gap-2 text-sm font-bold text-muted-foreground sm:grid-cols-2">
                      <span className="inline-flex items-center gap-2">
                        <UserRound className="h-4 w-4" />
                        Parent: {getParentName(request)}
                      </span>

                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        {request.parent?.user?.email ?? 'No email'}
                      </span>

                      <span className="inline-flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        {request.parent?.user?.phone ?? 'No phone'}
                      </span>

                      <span>Submitted: {formatDate(request.createdAt)}</span>

                      <span>Gender: {request.gender ?? 'Not specified'}</span>
                      <span>Date of birth: {request.dateOfBirth?.slice(0, 10)}</span>
                      <span>Branch: {getBranchName(request)}</span>
                      <span>Program: {getProgramName(request)}</span>
                    </div>

                    {request.medicalNotes ? (
                      <p className="mt-4 rounded-2xl bg-secondary/70 p-3 text-sm font-semibold text-muted-foreground">
                        {request.medicalNotes}
                      </p>
                    ) : null}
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
              No pending child registration requests.
            </div>
          ) : null}
        </section>
      )}
    </main>
  );
}
