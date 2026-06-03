import { useEffect, useState } from 'react';
import {
  SITE_SETTINGS_UPDATED_EVENT,
  fallbackSiteSettings,
  getCachedSiteSettings,
  getPublicSiteSettings,
} from '../services/settings.service';
import type { SiteSettingsDto } from '../types/settings.dto';

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettingsDto>(
    () => getCachedSiteSettings() ?? fallbackSiteSettings,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const handleSettingsUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SiteSettingsDto>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };

    window.addEventListener(SITE_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);

    void getPublicSiteSettings()
      .then((data) => {
        if (mounted) {
          setSettings(data);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
      window.removeEventListener(SITE_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    };
  }, []);

  return { settings, loading };
}
