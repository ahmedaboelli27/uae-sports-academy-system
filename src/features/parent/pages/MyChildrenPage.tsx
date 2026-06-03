import {
  AlertTriangle,
  Baby,
  CalendarCheck,
  Eye,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCcw,
  Search,
  UserRound,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  getParentChildren,
  type ParentPortalChild,
} from '@/features/parent/services/parent-children.service';
import { submitChildRegistrationRequest } from '@/features/child-registration-requests/services/child-registration-requests.service';
import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson } from '@/services/api/http';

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

type ChildRequestFormValues = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE';
  branchId: string;
  programId: string;
  photoUrl: string;
  medicalNotes: string;
};

const emptyChildRequestForm: ChildRequestFormValues = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: 'MALE',
  branchId: '',
  programId: '',
  photoUrl: '',
  medicalNotes: '',
};


export default function MyChildrenPage() {
  const [children, setChildren] = useState<ParentPortalChild[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddChildForm, setShowAddChildForm] = useState(false);
  const [isSubmittingChild, setIsSubmittingChild] = useState(false);
  const [childForm, setChildForm] = useState<ChildRequestFormValues>(
    emptyChildRequestForm,
  );
  const [branchOptions, setBranchOptions] = useState<
    { value: string; label: string }[]
  >([{ value: '', label: 'Select branch' }]);
  const [programOptions, setProgramOptions] = useState<
    { value: string; label: string }[]
  >([{ value: '', label: 'Select program' }]);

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

  function updateChildForm<K extends keyof ChildRequestFormValues>(
    key: K,
    value: ChildRequestFormValues[K],
  ) {
    setChildForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handlePhotoChange(file?: File | null) {
    if (!file) {
      updateChildForm('photoUrl', '');
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateChildForm('photoUrl', String(reader.result ?? ''));
    };

    reader.readAsDataURL(file);
  }

  async function handleSubmitChildRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setIsSubmittingChild(true);
    setError('');
    setSuccessMessage('');

    try {
      await submitChildRegistrationRequest({
        firstName: childForm.firstName.trim(),
        lastName: childForm.lastName.trim(),
        dateOfBirth: childForm.dateOfBirth,
        gender: childForm.gender,
        branchId: childForm.branchId || null,
        programId: childForm.programId || null,
        photoUrl: childForm.photoUrl || null,
        medicalNotes: childForm.medicalNotes.trim() || null,
      });

      setChildForm(emptyChildRequestForm);
      setShowAddChildForm(false);
      setSuccessMessage('يتم مراجعة طلبك وسوف نقوم بالرد عليك');
    } catch (submitError) {
      console.error(submitError);
      setError('Could not submit child registration request.');
    } finally {
      setIsSubmittingChild(false);
    }
  }

  async function loadFormOptions() {
    try {
      const optionsResponse = await getJson<any>(
        ENDPOINTS.admin.childRegistrationRequests.options,
      );

      const options = optionsResponse.data ?? optionsResponse;
      const branches = options.branches ?? [];
      const programs = options.programs ?? [];

      setBranchOptions([
        { value: '', label: 'Select branch' },
        ...branches.map((branch: any) => ({
          value: branch.id,
          label: branch.name,
        })),
      ]);

      setProgramOptions([
        { value: '', label: 'Select program' },
        ...programs.map((program: any) => ({
          value: program.id,
          label: program.name,
        })),
      ]);
    } catch (optionsError) {
      console.error(optionsError);
    }
  }

  useEffect(() => {
    void loadChildren();
    void loadFormOptions();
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
              <button
                type="button"
                onClick={() => setShowAddChildForm(true)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-black text-brand-blue shadow-[0_18px_35px_rgba(255,212,0,0.25)] transition hover:-translate-y-0.5 hover:bg-white"
              >
                <Plus className="h-4 w-4" />
                Add Child
              </button>

              <Link
                to="/parent/messages"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-sm font-black text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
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

      {successMessage ? (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {successMessage}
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
                  <div className="flex h-[112px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-brand-blue text-white shadow-[0_14px_28px_rgba(0,18,155,0.18)] dark:bg-brand-yellow dark:text-brand-blue">
                    {child.photoUrl ? (
                      <img
                        src={child.photoUrl}
                        alt={fullName(child)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserRound className="h-14 w-14" />
                    )}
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
      {showAddChildForm ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitChildRequest}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-border bg-card p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-blue text-white dark:bg-brand-yellow dark:text-brand-blue">
                  <Baby className="h-6 w-6" />
                </div>

                <h2 className="text-2xl font-black">Add Child Request</h2>

                <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
                  Submit your child information for academy review. The child will appear in My Children only after admin approval.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddChildForm(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-secondary"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2">
                <span className="text-sm font-black">First name</span>
                <input
                  required
                  value={childForm.firstName}
                  onChange={(event) => updateChildForm('firstName', event.target.value)}
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-black">Last name</span>
                <input
                  required
                  value={childForm.lastName}
                  onChange={(event) => updateChildForm('lastName', event.target.value)}
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-black">Date of birth</span>
                <input
                  required
                  type="date"
                  value={childForm.dateOfBirth}
                  onChange={(event) => updateChildForm('dateOfBirth', event.target.value)}
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                />
              </label>

              <label className="space-y-2">
                <span className="text-sm font-black">Gender</span>
                <select
                  value={childForm.gender}
                  onChange={(event) =>
                    updateChildForm('gender', event.target.value as 'MALE' | 'FEMALE')
                  }
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm font-black">Preferred branch</span>
                <select
                  value={childForm.branchId}
                  onChange={(event) => updateChildForm('branchId', event.target.value)}
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                >
                  {branchOptions.map((option) => (
                    <option key={option.value || 'empty-branch'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2">
                <span className="text-sm font-black">Preferred program</span>
                <select
                  value={childForm.programId}
                  onChange={(event) => updateChildForm('programId', event.target.value)}
                  className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                >
                  {programOptions.map((option) => (
                    <option key={option.value || 'empty-program'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-black">Child photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => handlePhotoChange(event.target.files?.[0])}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm font-semibold outline-none transition file:me-4 file:rounded-full file:border-0 file:bg-brand-blue file:px-4 file:py-2 file:text-sm file:font-black file:text-white"
                />
              </label>

              {childForm.photoUrl ? (
                <div className="sm:col-span-2">
                  <img
                    src={childForm.photoUrl}
                    alt="Child preview"
                    className="h-28 w-28 rounded-2xl object-cover ring-2 ring-brand-yellow/50"
                  />
                </div>
              ) : null}

              <label className="space-y-2 sm:col-span-2">
                <span className="text-sm font-black">Medical notes</span>
                <textarea
                  value={childForm.medicalNotes}
                  onChange={(event) => updateChildForm('medicalNotes', event.target.value)}
                  rows={4}
                  placeholder="Allergies, injuries, special notes..."
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowAddChildForm(false)}
                className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-background px-5 text-sm font-black transition hover:bg-secondary"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmittingChild}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-brand-blue-dark disabled:opacity-70 dark:bg-brand-yellow dark:text-brand-blue dark:hover:bg-white"
              >
                {isSubmittingChild ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Submit request
              </button>
            </div>
          </form>
        </div>
      ) : null}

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
