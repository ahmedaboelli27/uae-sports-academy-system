import {
  ArrowLeft,
  Camera,
  Loader2,
  Save,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  getParentChildById,
  updateParentChild,
} from '@/features/parent/services/parent-children.service';

type EditChildForm = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE';
  photoUrl: string;
  medicalNotes: string;
};

const emptyForm: EditChildForm = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: 'MALE',
  photoUrl: '',
  medicalNotes: '',
};

function toDateInput(value?: string | null) {
  if (!value) return '';
  return value.slice(0, 10);
}

export default function EditChildPage() {
  const { childId } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState<EditChildForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  function updateValue<K extends keyof EditChildForm>(
    key: K,
    value: EditChildForm[K],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handlePhotoChange(file?: File | null) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      updateValue('photoUrl', String(reader.result ?? ''));
    };

    reader.readAsDataURL(file);
  }

  useEffect(() => {
    async function loadChild() {
      if (!childId) {
        setError('Child id is missing.');
        setLoading(false);
        return;
      }

      try {
        const response = await getParentChildById(childId);
        const child = response.child;

        setForm({
          firstName: child.firstName ?? '',
          lastName: child.lastName ?? '',
          dateOfBirth: toDateInput(child.dateOfBirth),
          gender: child.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
          photoUrl: child.photoUrl ?? '',
          medicalNotes: child.medicalNotes ?? '',
        });
      } catch (loadError) {
        console.error(loadError);
        setError('Could not load child information.');
      } finally {
        setLoading(false);
      }
    }

    void loadChild();
  }, [childId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!childId) return;

    setSaving(true);
    setError('');
    setSuccessMessage('');

    try {
      await updateParentChild(childId, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        photoUrl: form.photoUrl || null,
        medicalNotes: form.medicalNotes.trim() || null,
      });

      setSuccessMessage('Child information updated successfully.');

      window.setTimeout(() => {
        navigate(`/parent/children/${childId}`);
      }, 600);
    } catch (saveError) {
      console.error(saveError);
      setError('Could not update child information.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 text-sm font-black text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue" />
          Loading child information...
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <Link
        to={childId ? `/parent/children/${childId}` : '/parent/children'}
        className="inline-flex items-center gap-2 text-sm font-black text-brand-blue dark:text-brand-yellow"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to child profile
      </Link>

      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-blue via-brand-blue-dark to-brand-dark p-6 text-white shadow-[0_26px_75px_rgba(0,18,155,0.24)] sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(255,212,0,0.24),transparent_30%),radial-gradient(circle_at_92%_18%,rgba(255,255,255,0.14),transparent_25%)]" />

        <div className="relative z-10">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-brand-yellow ring-1 ring-white/10">
            <Camera className="h-4 w-4" />
            Parent Portal
          </p>

          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            Edit Child Information
          </h1>

          <p className="mt-3 max-w-2xl text-sm font-semibold leading-7 text-white/70">
            Update your child profile information and photo.
          </p>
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

      <form
        onSubmit={handleSubmit}
        className="rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:p-6"
      >
        <div className="mb-8 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[2rem] bg-brand-blue text-white shadow-xl dark:bg-brand-yellow dark:text-brand-blue">
            {form.photoUrl ? (
              <img
                src={form.photoUrl}
                alt="Child"
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound className="h-14 w-14" />
            )}
          </div>

          <div className="space-y-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-brand-blue px-5 py-3 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-brand-blue-dark dark:bg-brand-yellow dark:text-brand-blue">
              <Camera className="h-4 w-4" />
              Change photo
              <input
                type="file"
                accept="image/*"
                onChange={(event) => handlePhotoChange(event.target.files?.[0])}
                className="hidden"
              />
            </label>

            {form.photoUrl ? (
              <button
                type="button"
                onClick={() => updateValue('photoUrl', '')}
                className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm font-black text-muted-foreground transition hover:bg-secondary"
              >
                <X className="h-4 w-4" />
                Remove photo
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-black">First name</span>
            <input
              required
              value={form.firstName}
              onChange={(event) => updateValue('firstName', event.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
            />
          </label>

          <label className="space-y-2">
            <span className="text-sm font-black">Last name</span>
            <input
              required
              value={form.lastName}
              onChange={(event) => updateValue('lastName', event.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
            />
          </label>

          <label className="space-y-2">
            <span className="text-sm font-black">Date of birth</span>
            <input
              required
              type="date"
              value={form.dateOfBirth}
              onChange={(event) => updateValue('dateOfBirth', event.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
            />
          </label>

          <label className="space-y-2">
            <span className="text-sm font-black">Gender</span>
            <select
              value={form.gender}
              onChange={(event) =>
                updateValue('gender', event.target.value as 'MALE' | 'FEMALE')
              }
              className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </label>

          <label className="space-y-2 sm:col-span-2">
            <span className="text-sm font-black">Medical notes</span>
            <textarea
              rows={4}
              value={form.medicalNotes}
              onChange={(event) => updateValue('medicalNotes', event.target.value)}
              className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm font-semibold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link
            to={childId ? `/parent/children/${childId}` : '/parent/children'}
            className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-background px-5 text-sm font-black transition hover:bg-secondary"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-brand-blue-dark disabled:opacity-70 dark:bg-brand-yellow dark:text-brand-blue dark:hover:bg-white"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save changes
          </button>
        </div>
      </form>
    </main>
  );
}
