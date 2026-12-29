'use client';

import { useAuth } from '@/hooks/useAuth';
import type { SupportedCurrency, SupportedPeriod, TableDensityOption, ThemeOption } from '@equitylensai/shared';
import { exchangeToMarket } from '@/utils/exchange';

const DEFAULTS = {
  defaultExchange: 'NSE' as const,
  preferredCurrency: 'INR' as SupportedCurrency,
  preferredPeriod: 'annual' as SupportedPeriod,
  defaultLandingPage: '/watchlists' as const,
  theme: 'dark' as ThemeOption,
  tableDensity: 'comfortable' as TableDensityOption,
};

export function useAppPreferences() {
  const { preferences } = useAuth();
  const p = preferences ?? DEFAULTS;

  return {
    ...DEFAULTS,
    ...p,
    defaultMarket: exchangeToMarket(p.defaultExchange ?? DEFAULTS.defaultExchange),
    isCompactTables: (p.tableDensity ?? DEFAULTS.tableDensity) === 'compact',
  };
}