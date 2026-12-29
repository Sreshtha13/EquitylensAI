'use client';

import { useEffect } from 'react';
import { useAppPreferences } from '@/hooks/useAppPreferences';

export function UserPreferencesEffects() {
  const { theme, tableDensity } = useAppPreferences();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-dark', 'theme-light');
    root.dataset.tableDensity = tableDensity;

    const prefersDark =
      theme === 'dark' ||
      (theme === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (prefersDark) {
      root.classList.add('theme-dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.add('theme-light');
      root.style.colorScheme = 'light';
    }
  }, [theme, tableDensity]);

  return null;
}