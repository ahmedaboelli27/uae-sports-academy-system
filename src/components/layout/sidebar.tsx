import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  BadgePercent,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  FileText,
  FolderOpen,
  Gauge,
  Image,
  LayoutGrid,
  Megaphone,
  Menu,
  MessageSquare,
  NotebookText,
  PartyPopper,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  Trophy,
  UserCog,
  UserRound,
  UsersRound,
  WalletCards,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';

import { ROUTE_PATHS } from '@/app/router/route-paths';
import { useAuthStore } from '@/features/auth/pages/auth.store';
import { cn } from '@/lib/utils';

export type SidebarRole = 'admin' | 'accountant' | 'coach' | 'parent';

export interface SidebarItem {
  label: string;
  path: string;
  icon?: LucideIcon;
  allowedRoles?: SidebarRole[];
  badge?: string;
}

interface SidebarProps {
  items: SidebarItem[];
  title?: string;
  className?: string;
  currentRole?: SidebarRole;
}

function normalizeLabel(label: string) {
  return label
    .trim()
    .replace(/\s+/g, '')
    .replace(/^[A-Z]/, (char) => char.toLowerCase());
}

function resolveAssetUrl(value?: string | null) {
  if (!value) return '';

  if (
    value.startsWith('data:') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  ) {
    return value;
  }

  const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
  const origin = String(apiUrl).replace(/\/api\/?$/, '');

  return `${origin}${value.startsWith('/') ? value : `/${value}`}`;
}

function getRoleProfilePath(role?: SidebarRole) {
  if (role === 'coach') return '/coach/profile';
  if (role === 'parent') return '/parent/profile';
  if (role === 'admin' || role === 'accountant') return '/admin/profile';

  return '';
}

function getSidebarIcon(item: SidebarItem): LucideIcon {
  if (item.icon) return item.icon;

  const path = item.path.toLowerCase();
  const label = normalizeLabel(item.label).toLowerCase();

  if (path.includes('dashboard') || label.includes('dashboard')) return Gauge;
  if (path.includes('students') || label.includes('student')) return UsersRound;
  if (path.includes('parents') || label.includes('parent')) return UserRound;
  if (path.includes('coach-requests')) return ShieldCheck;
  if (path.includes('coaches') || label.includes('coach')) return Dumbbell;
  if (path.includes('programs') || label.includes('program')) return Trophy;
  if (path.includes('sports') || label.includes('sport')) return Trophy;
  if (path.includes('branches') || label.includes('branch')) return Building2;
  if (path.includes('schedule') || label.includes('schedule')) return CalendarDays;
  if (path.includes('attendance') || label.includes('attendance')) return ClipboardCheck;

  if (path.includes('finance') || label.includes('finance')) return WalletCards;
  if (path.includes('subscriptions') || label.includes('subscription')) return CreditCard;
  if (path.includes('payments') || label.includes('payment')) return CreditCard;
  if (path.includes('invoices') || label.includes('invoice')) return Receipt;

  if (path.includes('offers') || label.includes('offer')) return BadgePercent;
  if (path.includes('coupons') || label.includes('coupon')) return TicketPercent;
  if (path.includes('events') || label.includes('event')) return PartyPopper;
  if (path.includes('camps') || label.includes('camp')) return FolderOpen;
  if (path.includes('leads') || label.includes('lead')) return Megaphone;
  if (path.includes('trial')) return Sparkles;

  if (path.includes('reports') || label.includes('report')) return BarChart3;
  if (path.includes('notifications') || label.includes('notification')) return Bell;

  if (path.includes('cms') || label.includes('cms')) return FileText;
  if (path.includes('gallery') || label.includes('gallery')) return Image;

  if (path.includes('users') || label.includes('user')) return UserCog;
  if (path.includes('roles') || label.includes('permission')) return ShieldCheck;
  if (path.includes('settings') || label.includes('setting')) return Settings;
  if (path.includes('audit') || label.includes('audit')) return NotebookText;

  if (path.includes('messages') || label.includes('message')) return MessageSquare;
  if (path.includes('documents') || label.includes('document')) return FileText;
  if (path.includes('incident')) return AlertTriangle;
  if (path.includes('profile')) return UserRound;

  return LayoutGrid;
}

function getIconTone(index: number, isActive: boolean) {
  const tones = [
    'text-yellow-300 bg-yellow-400/15 ring-yellow-300/25',
    'text-blue-300 bg-blue-500/15 ring-blue-300/25',
    'text-green-300 bg-green-500/15 ring-green-300/25',
    'text-purple-300 bg-purple-500/15 ring-purple-300/25',
    'text-orange-300 bg-orange-500/15 ring-orange-300/25',
    'text-pink-300 bg-pink-500/15 ring-pink-300/25',
    'text-cyan-300 bg-cyan-500/15 ring-cyan-300/25',
    'text-emerald-300 bg-emerald-500/15 ring-emerald-300/25',
    'text-red-300 bg-red-500/15 ring-red-300/25',
    'text-amber-300 bg-amber-500/15 ring-amber-300/25',
    'text-indigo-300 bg-indigo-500/15 ring-indigo-300/25',
    'text-slate-200 bg-slate-500/15 ring-slate-300/25',
  ];

  if (isActive) {
    return 'bg-brand-blue text-white ring-brand-blue/20 shadow-[0_10px_24px_rgba(0,18,155,0.24)]';
  }

  return tones[index % tones.length];
}

function getSidebarTranslationKey(item: SidebarItem) {
  const path = item.path.toLowerCase();

  if (path.includes('dashboard')) return 'dashboard';
  if (path.includes('students')) return 'students';
  if (path.includes('parents')) return 'parents';
  if (path.includes('coach-requests')) return 'coach-requests';
  if (path.includes('coaches')) return 'coaches';
  if (path.includes('programs')) return 'programs';
  if (path.includes('sports')) return 'sports';
  if (path.includes('branches')) return 'branches';
  if (path.includes('schedule')) return 'schedule';
  if (path.includes('attendance')) return 'attendance';

  if (path.includes('finance/subscriptions')) return 'subscriptions';
  if (path.includes('finance/payments')) return 'payments';
  if (path.includes('finance/invoices')) return 'invoices';
  if (path.includes('finance')) return 'finance';

  if (path.includes('offers')) return 'offers';
  if (path.includes('coupons')) return 'coupons';
  if (path.includes('events')) return 'events';
  if (path.includes('camps')) return 'camps';
  if (path.includes('leads')) return 'leads';
  if (path.includes('trial')) return 'trialRequests';

  if (path.includes('reports')) return 'reports';
  if (path.includes('notifications')) return 'notifications';

  if (path.includes('cms/home')) return 'cmsHome';
  if (path.includes('cms/gallery')) return 'cmsGallery';
  if (path.includes('cms')) return 'cms';

  if (path.includes('users')) return 'users';
  if (path.includes('roles')) return 'rolesPermissions';
  if (path.includes('settings')) return 'settings';
  if (path.includes('audit')) return 'auditLogs';

  if (path.includes('today')) return 'todaySessions';
  if (path.includes('assessments')) return 'assessments';
  if (path.includes('progress')) return 'progressNotes';
  if (path.includes('incident')) return 'incidentReport';
  if (path.includes('documents')) return 'documents';
  if (path.includes('messages')) return 'messages';
  if (path.includes('profile')) return 'profileSettings';
  if (path.includes('children')) return 'myChildren';
  if (path.includes('make-up') || path.includes('makeup')) return 'makeUpRequest';

  return normalizeLabel(item.label);
}

function getItemLabel(item: SidebarItem, t: ReturnType<typeof useTranslation>['t']) {
  const key = getSidebarTranslationKey(item);

  return t(`sidebar.items.${key}`, {
    defaultValue: item.label,
  });
}

export function Sidebar({
  items,
  title,
  className,
  currentRole,
}: SidebarProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const currentUser = useAuthStore((state) => state.currentUser);

  const displayName = [currentUser?.firstName, currentUser?.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();

  const avatarUrl = resolveAssetUrl(currentUser?.avatarUrl);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const sidebarItems = useMemo(() => {
    const canSeeAdminBranches = currentRole === 'admin';

    const hasBranchesItem = items.some(
      (item) => item.path === ROUTE_PATHS.admin.branches,
    );

    const adminBranchesItem: SidebarItem = {
      label: 'Branches',
      path: ROUTE_PATHS.admin.branches,
      icon: Building2,
      allowedRoles: ['admin'],
    };

    const profilePath = getRoleProfilePath(currentRole);

    const hasProfileItem = profilePath
      ? items.some((item) => item.path === profilePath)
      : true;

    const profileItem: SidebarItem | null =
      profilePath && !hasProfileItem
        ? {
          label: 'Profile',
          path: profilePath,
          icon: UserRound,
          allowedRoles: currentRole ? [currentRole] : undefined,
        }
        : null;

    const nextItems = [
      ...items,
      ...(canSeeAdminBranches && !hasBranchesItem ? [adminBranchesItem] : []),
      ...(profileItem ? [profileItem] : []),
    ];

    return nextItems.filter((item) => {
      if (!item.allowedRoles || item.allowedRoles.length === 0) return true;
      if (!currentRole) return false;

      return item.allowedRoles.includes(currentRole);
    });
  }, [items, currentRole]);

  const closeSidebar = () => {
    setIsOpen(false);
  };

  const renderSidebarContent = () => {
    return (
      <>
        <button
          type="button"
          onClick={closeSidebar}
          className="absolute end-4 top-4 z-30 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] text-white shadow-sm backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-brand-yellow hover:bg-brand-yellow hover:text-brand-blue"
          aria-label={t('sidebar.closeMenu', {
            defaultValue: 'Close sidebar menu',
          })}
        >
          <X className="h-6 w-6" />
        </button>

        <div className="px-5 pb-5 pt-5">
          <div className="relative mt-0 overflow-hidden rounded-[1.65rem] border border-brand-yellow/20 bg-gradient-to-br from-[#1238ff] via-brand-blue to-[#06103a] p-4 text-white shadow-[0_22px_65px_rgba(0,18,155,0.36)]">
            <div className="absolute -end-12 top-6 h-32 w-32 rounded-full border border-white/10" />
            <div className="absolute -end-16 top-12 h-44 w-44 rounded-full border border-white/10" />
            <div className="absolute -start-8 -top-10 h-28 w-28 rounded-full bg-brand-yellow/18 blur-3xl" />
            <div className="absolute -bottom-12 -end-12 h-32 w-32 rounded-full bg-white/10 blur-3xl" />

            <div className="relative flex items-center gap-4">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-brand-yellow/55 bg-brand-yellow text-brand-blue shadow-[0_18px_40px_rgba(0,0,0,0.22)]">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <LayoutGrid className="h-6 w-6" />
                )}

                <span className="absolute bottom-0.5 end-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#1238ff] bg-green-400 shadow-[0_0_12px_rgba(74,222,128,0.8)]" />
              </div>

              <div className="min-w-0">
                <p className="truncate text-[10px] font-black uppercase tracking-[0.24em] text-brand-yellow/80">
                  {title ?? t('sidebar.title')}
                </p>

                <h2 className="mt-1 truncate text-lg font-black tracking-tight">
                  {displayName || t('sidebar.navigation')}
                </h2>

                <p className="mt-1 truncate text-xs font-bold text-white/70">
                  {currentUser?.email ??
                    (currentRole
                      ? t(`sidebar.roles.${currentRole}`)
                      : t('sidebar.roles.unknown'))}
                </p>
              </div>
            </div>
          </div>
        </div>

        <nav
          className={cn(
            'sidebar-scroll flex flex-1 flex-col gap-2 overflow-y-auto px-8 py-2 pb-8',
            '[scrollbar-width:thin] [scrollbar-color:rgba(255,212,0,0.55)_rgba(255,255,255,0.06)]',
          )}
        >
          <p className="px-1 pb-2 text-xs font-black uppercase tracking-[0.28em] text-muted-foreground">
            Main Menu
          </p>

          {sidebarItems.map((item, index) => {
            const Icon = getSidebarIcon(item);
            const label = getItemLabel(item, t);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path.split('/').filter(Boolean).length <= 2}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  cn(
                    'group relative flex min-h-[2.7rem] items-center gap-3 overflow-hidden rounded-[1.15rem] border px-3 text-sm font-black transition-all duration-200',
                    isActive
                      ? 'border-brand-yellow/70 bg-gradient-to-r from-brand-yellow to-yellow-300 text-brand-blue shadow-[0_18px_38px_rgba(255,212,0,0.28)]'
                      : 'border-white/10 bg-white/[0.045] text-muted-foreground hover:border-brand-yellow/25 hover:bg-white/[0.075] hover:text-foreground hover:shadow-[0_12px_28px_rgba(0,0,0,0.16)]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span className="absolute inset-y-2 left-0 w-1 rounded-e-full bg-brand-blue" />
                    ) : null}

                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 transition-all duration-200',
                        getIconTone(index, isActive),
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <span className="min-w-0 flex-1 truncate">{label}</span>

                    {item.badge ? (
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-black',
                          isActive
                            ? 'bg-brand-blue/10 text-brand-blue'
                            : 'bg-brand-yellow/15 text-brand-blue dark:text-brand-yellow',
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : null}

                    <ChevronRight
                      className={cn(
                        'h-4 w-4 shrink-0 transition-all rtl:rotate-180',
                        isActive
                          ? 'translate-x-0 opacity-100 rtl:translate-x-0'
                          : 'opacity-55 group-hover:translate-x-0.5 group-hover:opacity-100 rtl:group-hover:-translate-x-0.5',
                      )}
                    />
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </>
    );
  };

  return (
    <>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('sidebar.openMenu', {
            defaultValue: 'Open sidebar menu',
          })}
          aria-expanded={false}
          className={cn(
            'group fixed left-4 top-1/2 z-[140] flex -translate-y-1/2 items-center gap-3 rounded-[1.35rem] border border-brand-yellow/35 bg-brand-dark/92 px-2.5 py-2.5 text-white shadow-[0_22px_55px_rgba(0,18,155,0.32)] outline-none backdrop-blur-xl transition-all duration-300',
            'hover:left-5 hover:border-brand-yellow/70 hover:bg-brand-blue hover:shadow-[0_28px_70px_rgba(0,18,155,0.42)] focus-visible:ring-4 focus-visible:ring-brand-yellow/35',
          )}
        >
          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-brand-yellow shadow-[0_0_18px_rgba(255,212,0,0.95)] group-hover:animate-ping" />

          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-yellow text-brand-blue shadow-[0_12px_28px_rgba(255,212,0,0.25)] transition group-hover:rotate-6 group-hover:scale-105">
            <Menu className="h-5 w-5" />
          </span>

          <span className="hidden pe-2 text-xs font-black uppercase tracking-[0.2em] text-brand-yellow sm:inline">
            Menu
          </span>
        </button>
      ) : null}

      <div
        className={cn(
          'fixed inset-0 z-[120] bg-brand-dark/60 backdrop-blur-sm transition-opacity duration-300',
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <button
          type="button"
          aria-label={t('sidebar.closeMenu', {
            defaultValue: 'Close sidebar menu',
          })}
          onClick={closeSidebar}
          className="absolute inset-0 h-full w-full cursor-default"
        />
      </div>

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-[130] flex w-[92vw] max-w-[25rem] flex-col border-r border-white/10 bg-background/95 shadow-[0_35px_100px_rgba(15,23,42,0.34)] backdrop-blur-2xl transition-transform duration-300 ease-out',
          'dark:bg-brand-dark/95',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          className,
        )}
      >
        {renderSidebarContent()}
      </aside>
    </>
  );
}

export default Sidebar;