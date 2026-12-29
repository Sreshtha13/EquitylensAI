import type { SupportedCurrency } from '@equitylensai/shared';

export function localeForCurrency(currency: SupportedCurrency | string | undefined): string {
  if (currency === 'INR') return 'en-IN';
  if (currency === 'USD') return 'en-US';
  return 'en-IN';
}

export function formatMoney(
  value: number | null | undefined,
  currency: SupportedCurrency | string | undefined = 'INR',
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sym = currency === 'USD' ? '$' : '₹';
  const locale = localeForCurrency(currency);
  return `${sym}${value.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    ...options,
  })}`;
}

export function formatNumber(
  value: number | null | undefined,
  currency?: SupportedCurrency | string,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString(localeForCurrency(currency), options);
}