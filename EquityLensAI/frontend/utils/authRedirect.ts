import type { SupportedLandingPage } from '@equitylensai/shared';

export function getSafeRedirect(value: string | null | undefined): string {
  if (!value) return '/watchlists';
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/watchlists';
  }
  return value;
}

export function resolvePostAuthPath(
  redirectQuery: string | null,
  landingPage?: SupportedLandingPage | null,
): string {
  if (redirectQuery) return getSafeRedirect(redirectQuery);
  if (landingPage) return getSafeRedirect(landingPage);
  return '/watchlists';
}