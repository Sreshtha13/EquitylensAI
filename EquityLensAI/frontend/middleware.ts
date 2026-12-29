import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PRIVATE_PREFIXES = [
  '/dashboard',
  '/portfolio',
  '/watchlists',
  '/favorites',
  '/alerts',
  '/notifications',
  '/settings',
  '/screener/saved',
  '/compare/saved',
  '/research/templates',
  '/copilot',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isResearchWorkspace = /^\/research\/[^/]+/.test(pathname) && pathname !== '/research/templates';
  const isPrivate =
    isResearchWorkspace ||
    PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!isPrivate) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.get('equitylens_session')?.value === '1';
  if (hasSession) {
    return NextResponse.next();
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.searchParams.set('redirect', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/portfolio/:path*',
    '/watchlists/:path*',
    '/favorites/:path*',
    '/alerts/:path*',
    '/notifications/:path*',
    '/settings/:path*',
    '/screener/saved/:path*',
    '/compare/saved/:path*',
    '/research/templates',
    '/research/:researchId/:path*',
    '/copilot/:path*',
  ],
};
