import { ENDPOINTS } from '@/services/api/endpoints';
import { getJson, patchJson } from '@/services/api/http';
import type {
  SiteSettingsDto,
  SiteSettingsGroup,
  UpdateAdminSettingsPayloadDto,
} from '../types/settings.dto';

export const SITE_SETTINGS_UPDATED_EVENT = 'aspirex:site-settings-updated';

const fallbackSettings: SiteSettingsDto = {
  branding: {
    academyName: 'AspireX Sports Academy',
    shortName: 'AspireX',
    logoUrl: '',
    darkLogoUrl: '',
    faviconUrl: '',
    primaryColor: '#00129B',
    secondaryColor: '#FFD400',
  },
  contact: {
    phone: '+971 50 000 0000',
    whatsapp: '+971 50 000 0000',
    email: 'info@academy.ae',
    address: 'Dubai Sports City',
    city: 'Dubai',
    country: 'United Arab Emirates',
    workingHours: 'Sunday - Thursday | 9:00 AM - 9:00 PM',
  },
  social: {
    instagramUrl: '',
    facebookUrl: '',
    tiktokUrl: '',
    youtubeUrl: '',
    linkedinUrl: '',
    websiteUrl: '',
  },
  publicWebsite: {
    heroTitle: 'Build confident young athletes with elite coaching',
    heroSubtitle: 'Professional coaching, smart tracking, and family-focused growth.',
    defaultMetaTitle: 'AspireX Sports Academy',
    defaultMetaDescription: 'Professional youth sports academy in the UAE.',
    enableOffers: true,
    enableBlog: true,
    enableGallery: true,
    enableEvents: true,
  },
  system: {
    maintenanceMode: false,
    registrationEnabled: true,
    trialBookingEnabled: true,
    defaultLocale: 'en',
  },
};

let cachedSiteSettings: SiteSettingsDto | null = null;

function deepMergeSettings(
  source: SiteSettingsDto,
  incoming: Partial<SiteSettingsDto>,
): SiteSettingsDto {
  return {
    branding: { ...source.branding, ...(incoming.branding ?? {}) },
    contact: { ...source.contact, ...(incoming.contact ?? {}) },
    social: { ...source.social, ...(incoming.social ?? {}) },
    publicWebsite: { ...source.publicWebsite, ...(incoming.publicWebsite ?? {}) },
    system: { ...source.system, ...(incoming.system ?? {}) },
  };
}

function hexToRgb(hex: string, fallback: [number, number, number]) {
  const normalized = hex.trim().replace('#', '');

  if (!/^[0-9A-Fa-f]{6}$/.test(normalized)) {
    return fallback;
  }

  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ] as [number, number, number];
}

function setRgbVariable(name: string, rgb: [number, number, number]) {
  document.documentElement.style.setProperty(name, rgb.join(' '));
}

function updateMetaTag(name: string, content: string) {
  if (!content) {
    return;
  }

  let tag = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);

  if (!tag) {
    tag = document.createElement('meta');
    tag.name = name;
    document.head.appendChild(tag);
  }

  tag.content = content;
}

function updateFavicon(url: string) {
  if (!url.trim()) {
    return;
  }

  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');

  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }

  link.href = url;
}

export function applySiteSettingsToDocument(settings: SiteSettingsDto) {
  if (typeof document === 'undefined') {
    return;
  }

  const primaryRgb = hexToRgb(settings.branding.primaryColor, [0, 18, 155]);
  const secondaryRgb = hexToRgb(settings.branding.secondaryColor, [255, 212, 0]);

  document.documentElement.style.setProperty('--brand-blue', settings.branding.primaryColor);
  document.documentElement.style.setProperty('--brand-yellow', settings.branding.secondaryColor);
  setRgbVariable('--brand-blue-rgb', primaryRgb);
  setRgbVariable('--brand-blue-dark-rgb', primaryRgb);
  setRgbVariable('--brand-yellow-rgb', secondaryRgb);

  document.title = settings.publicWebsite.defaultMetaTitle || settings.branding.academyName;
  updateMetaTag('description', settings.publicWebsite.defaultMetaDescription);
  updateFavicon(settings.branding.faviconUrl);
}

export function getCachedSiteSettings() {
  return cachedSiteSettings;
}

export function publishSiteSettings(settings: SiteSettingsDto) {
  cachedSiteSettings = settings;
  applySiteSettingsToDocument(settings);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<SiteSettingsDto>(SITE_SETTINGS_UPDATED_EVENT, {
        detail: settings,
      }),
    );
  }
}

export async function getPublicSiteSettings(): Promise<SiteSettingsDto> {
  try {
    const data = await getJson<Partial<SiteSettingsDto>>(ENDPOINTS.public.siteSettings);
    const settings = deepMergeSettings(fallbackSettings, data);
    publishSiteSettings(settings);
    return settings;
  } catch {
    publishSiteSettings(cachedSiteSettings ?? fallbackSettings);
    return cachedSiteSettings ?? fallbackSettings;
  }
}

export async function getAdminSettings(): Promise<SiteSettingsDto> {
  const data = await getJson<Partial<SiteSettingsDto>>(ENDPOINTS.admin.settings.list);
  const settings = deepMergeSettings(fallbackSettings, data);
  publishSiteSettings(settings);
  return settings;
}

export async function getAdminSettingsGroup(
  group: SiteSettingsGroup,
): Promise<SiteSettingsDto[SiteSettingsGroup]> {
  return getJson<SiteSettingsDto[SiteSettingsGroup]>(
    ENDPOINTS.admin.settings.group(group),
  );
}

export async function updateAdminSettings(
  payload: UpdateAdminSettingsPayloadDto,
): Promise<SiteSettingsDto> {
  const data = await patchJson<Partial<SiteSettingsDto>, UpdateAdminSettingsPayloadDto>(
    ENDPOINTS.admin.settings.update,
    payload,
  );
  const settings = deepMergeSettings(fallbackSettings, data);
  publishSiteSettings(settings);
  return settings;
}

export { fallbackSettings as fallbackSiteSettings };
