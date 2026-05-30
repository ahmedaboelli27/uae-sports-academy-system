import {
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';

import { ROUTE_PATHS } from '@/app/router/route-paths';
import { API_BASE_URL } from '@/config/app';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/features/auth/pages/auth.store';
import {
  changePassword,
  getProfile,
  updateProfile,
  uploadAvatar,
  type ProfileUserDto,
} from '@/features/profile/services/profile.service';
import { cn } from '@/lib/utils';

interface ProfileFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  locale: string;
  avatarUrl: string;
  role: string;
}

const emptyProfile: ProfileFormState = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  nationality: '',
  locale: 'en',
  avatarUrl: '',
  role: 'guest',
};

function toFormState(profile: ProfileUserDto): ProfileFormState {
  return {
    firstName: profile.firstName ?? '',
    lastName: profile.lastName ?? '',
    email: profile.email ?? '',
    phone: profile.phone ?? '',
    nationality: profile.nationality ?? '',
    locale: profile.locale ?? 'en',
    avatarUrl: profile.avatarUrl ?? '',
    role: profile.role ?? 'guest',
  };
}

function resolveAssetUrl(src?: string | null) {
  if (!src) return null;

  if (/^https?:\/\//i.test(src) || src.startsWith('data:')) {
    return src;
  }

  if (src.startsWith('/')) {
    return `${API_BASE_URL.replace(/\/$/, '')}${src}`;
  }

  return src;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error === 'object' && error && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }

  return fallback;
}

export default function ProfileSettingsPage() {
  const { t } = useTranslation();
  const currentUser = useAuthStore((state) => state.currentUser);
  const setCurrentUser = useAuthStore((state) => state.setCurrentUser);

  const [form, setForm] = useState<ProfileFormState>(() =>
    currentUser
      ? toFormState({
          ...currentUser,
          role: currentUser.role,
        })
      : emptyProfile,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const fullName = useMemo(
    () => `${form.firstName} ${form.lastName}`.trim() || form.email,
    [form.email, form.firstName, form.lastName],
  );

  const avatarSrc = useMemo(() => resolveAssetUrl(form.avatarUrl), [form.avatarUrl]);
  const isParent = form.role === 'parent';
  const isAdmin = form.role === 'admin' || form.role === 'accountant';
  const showNationality = form.role === 'parent' || form.role === 'coach';

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      setLoading(true);
      setError('');

      try {
        const profile = await getProfile();
        if (!mounted) return;

        setForm(toFormState(profile));
        setCurrentUser(profile);
      } catch (loadError) {
        if (!mounted) return;

        setError(
          getErrorMessage(
            loadError,
            t('profileSettings.messages.loadError', {
              defaultValue: 'Could not load profile data.',
            }),
          ),
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      mounted = false;
    };
  }, [setCurrentUser, t]);

  const updateField = (key: keyof ProfileFormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage('');
    setError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const updated = await updateProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone || null,
        locale: form.locale || 'en',
        nationality: showNationality ? form.nationality || null : undefined,
      });

      setForm(toFormState(updated));
      setCurrentUser(updated);
      setMessage(
        t('profileSettings.messages.saved', {
          defaultValue: 'Profile updated successfully.',
        }),
      );
    } catch (submitError) {
      setError(
        getErrorMessage(
          submitError,
          t('profileSettings.messages.saveError', {
            defaultValue: 'Could not update profile.',
          }),
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    setAvatarUploading(true);
    setMessage('');
    setError('');

    try {
      const updated = await uploadAvatar(file);
      setForm(toFormState(updated));
      setCurrentUser(updated);
      setMessage(
        t('profileSettings.messages.avatarSaved', {
          defaultValue: 'Profile photo updated successfully.',
        }),
      );
    } catch (avatarError) {
      setError(
        getErrorMessage(
          avatarError,
          t('profileSettings.messages.avatarError', {
            defaultValue: 'Could not upload profile photo.',
          }),
        ),
      );
    } finally {
      setAvatarUploading(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordSaving(true);
    setMessage('');
    setError('');

    try {
      await changePassword(passwordForm);
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setMessage(
        t('profileSettings.messages.passwordSaved', {
          defaultValue: 'Password changed successfully.',
        }),
      );
    } catch (passwordError) {
      setError(
        getErrorMessage(
          passwordError,
          t('profileSettings.messages.passwordError', {
            defaultValue: 'Could not change password.',
          }),
        ),
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-3xl border border-border bg-card px-5 py-4 text-sm font-bold text-muted-foreground shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue dark:text-brand-yellow" />
          {t('profileSettings.loading', { defaultValue: 'Loading profile...' })}
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-blue via-brand-blue-dark to-brand-dark p-6 text-white shadow-[0_26px_75px_rgba(0,18,155,0.24)] sm:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_12%_20%,rgba(255,212,0,0.24),transparent_30%),radial-gradient(circle_at_92%_18%,rgba(255,255,255,0.14),transparent_25%)]" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.6rem] bg-brand-yellow text-2xl font-black uppercase text-brand-blue shadow-[0_18px_40px_rgba(255,212,0,0.28)] ring-4 ring-white/15">
              {avatarSrc ? (
                <img src={avatarSrc} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-9 w-9" />
              )}
            </div>

            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-brand-yellow ring-1 ring-white/10">
                <ShieldCheck className="h-4 w-4" />
                {t('profileSettings.badge', { defaultValue: 'Profile Settings' })}
              </p>

              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                {fullName}
              </h1>

              <p className="mt-2 text-sm font-semibold text-white/70">
                {t(`topbar.roles.${form.role}`, { defaultValue: form.role })} · {form.email}
              </p>
            </div>
          </div>

          <label className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-black text-brand-blue shadow-[0_16px_35px_rgba(255,212,0,0.25)] transition hover:-translate-y-0.5 hover:bg-white">
            {avatarUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {t('profileSettings.avatar.upload', { defaultValue: 'Upload photo' })}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleAvatarChange}
              disabled={avatarUploading}
            />
          </label>
        </div>
      </section>

      {(message || error) ? (
        <div
          className={cn(
            'rounded-3xl border px-5 py-4 text-sm font-bold shadow-sm',
            error
              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
          )}
        >
          {error || message}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <form onSubmit={handleSubmit} className="rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue dark:bg-brand-yellow/10 dark:text-brand-yellow">
              <UserRound className="h-5 w-5" />
            </div>

            <div>
              <h2 className="text-xl font-black">
                {t('profileSettings.personal.title', { defaultValue: 'Personal information' })}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t('profileSettings.personal.description', {
                  defaultValue: 'Update the data saved in the database.',
                })}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <ProfileInput label={t('profileSettings.fields.firstName', { defaultValue: 'First name' })} value={form.firstName} onChange={(value) => updateField('firstName', value)} />
            <ProfileInput label={t('profileSettings.fields.lastName', { defaultValue: 'Last name' })} value={form.lastName} onChange={(value) => updateField('lastName', value)} />
            <ProfileInput label={t('profileSettings.fields.email', { defaultValue: 'Email' })} type="email" value={form.email} onChange={(value) => updateField('email', value)} />
            <ProfileInput label={t('profileSettings.fields.phone', { defaultValue: 'Phone' })} value={form.phone} onChange={(value) => updateField('phone', value)} />

            {showNationality ? (
              <ProfileInput label={t('profileSettings.fields.nationality', { defaultValue: 'Nationality' })} value={form.nationality} onChange={(value) => updateField('nationality', value)} />
            ) : null}

            <label className="block">
              <span className="mb-2 block text-sm font-black text-foreground">
                {t('profileSettings.fields.locale', { defaultValue: 'Language' })}
              </span>
              <select
                value={form.locale}
                onChange={(event) => updateField('locale', event.target.value)}
                className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-bold outline-none transition focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:focus:border-brand-yellow dark:focus:ring-brand-yellow/10"
              >
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </label>
          </div>

          <div className="mt-6 flex justify-end">
            <Button type="submit" disabled={saving} className="h-12 rounded-full px-6 font-black">
              {saving ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <Save className="me-2 h-4 w-4" />}
              {t('profileSettings.actions.save', { defaultValue: 'Save changes' })}
            </Button>
          </div>
        </form>

        <div className="space-y-6">
          <form onSubmit={handlePasswordSubmit} className="rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-yellow/20 text-brand-blue dark:text-brand-yellow">
                <KeyRound className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-xl font-black">
                  {t('profileSettings.password.title', { defaultValue: 'Change password' })}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t('profileSettings.password.description', {
                    defaultValue: 'Your password will be updated in the database.',
                  })}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <PasswordInput label={t('profileSettings.fields.currentPassword', { defaultValue: 'Current password' })} value={passwordForm.currentPassword} onChange={(value) => setPasswordForm((current) => ({ ...current, currentPassword: value }))} />
              <PasswordInput label={t('profileSettings.fields.newPassword', { defaultValue: 'New password' })} value={passwordForm.newPassword} onChange={(value) => setPasswordForm((current) => ({ ...current, newPassword: value }))} />
              <PasswordInput label={t('profileSettings.fields.confirmPassword', { defaultValue: 'Confirm new password' })} value={passwordForm.confirmPassword} onChange={(value) => setPasswordForm((current) => ({ ...current, confirmPassword: value }))} />
            </div>

            <Button type="submit" disabled={passwordSaving} className="mt-5 h-12 w-full rounded-full font-black">
              {passwordSaving ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <KeyRound className="me-2 h-4 w-4" />}
              {t('profileSettings.actions.changePassword', { defaultValue: 'Change password' })}
            </Button>
          </form>

          <section className="rounded-[2rem] border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue dark:bg-brand-yellow/10 dark:text-brand-yellow">
                {isParent ? <UsersRound className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </div>

              <div>
                <h2 className="text-xl font-black">
                  {isParent
                    ? t('profileSettings.children.title', { defaultValue: 'Linked children' })
                    : t('profileSettings.access.title', { defaultValue: 'Account access' })}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {isParent
                    ? t('profileSettings.children.description', {
                        defaultValue: 'Children will be connected to the database in Phase 2.',
                      })
                    : isAdmin
                      ? t('profileSettings.access.adminDescription', {
                          defaultValue: 'Admin profile is separated from parent children management.',
                        })
                      : t('profileSettings.access.description', {
                          defaultValue: 'Your account permissions are based on your role.',
                        })}
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-secondary/60 p-4 text-sm font-bold text-muted-foreground">
              {isParent
                ? t('profileSettings.children.phaseTwoNote', {
                    defaultValue: 'Child records remain in the parent portal and will be fully synchronized with admin students in Phase 2.',
                  })
                : t('profileSettings.access.separateLoginNote', {
                    defaultValue: 'If an admin has a child in the academy, they must use a separate parent account to manage that child.',
                  })}
            </div>

            {isParent ? (
              <a
                href={ROUTE_PATHS.parent.children}
                className="mt-4 inline-flex h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-black transition hover:-translate-y-0.5 hover:border-brand-yellow hover:bg-brand-yellow/10"
              >
                {t('profileSettings.children.openChildren', {
                  defaultValue: 'Open children page',
                })}
              </a>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}

interface ProfileInputProps {
  label: string;
  value: string;
  type?: string;
  onChange: (value: string) => void;
}

function ProfileInput({ label, value, type = 'text', onChange }: ProfileInputProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-black text-foreground">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-bold outline-none transition placeholder:text-muted-foreground/70 focus:border-brand-blue focus:ring-4 focus:ring-brand-blue/10 dark:focus:border-brand-yellow dark:focus:ring-brand-yellow/10"
      />
    </label>
  );
}

function PasswordInput(props: ProfileInputProps) {
  return <ProfileInput {...props} type="password" />;
}
