'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadNotificationsCount } from '@/hooks/useNotifications';

export function SiteHeader() {
  const pathname = usePathname();
  const { user, profile, isAuthenticated, isLoading, logout } = useAuth();
  const { data: unreadData } = useUnreadNotificationsCount();
  const unreadCount = unreadData?.unreadCount ?? 0;
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileNavOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen || isDesktop) {
      return;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileNavOpen, isDesktop]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navLinks = [
    { href: '/stocks', label: 'Stocks' },
    { href: '/market', label: 'Markets' },
    { href: '/calendar', label: 'Calendar' },
    { href: '/news', label: 'News' },
    { href: '/announcements', label: 'Announcements' },
    { href: '/screener', label: 'Screener' },
    { href: '/compare', label: 'Compare' },
    { href: '/compare/saved', label: 'Saved Compare' },
    { href: '/research', label: 'Research' },
    { href: '/copilot', label: 'Copilot' },
    { href: '/risk', label: 'Risk' },
    { href: '/valuation', label: 'Valuation' },
    ...(isAuthenticated
      ? [
          { href: '/dashboard', label: 'Dashboard' },
          { href: '/portfolio', label: 'Portfolio' },
          { href: '/watchlists', label: 'Watchlists' },
          { href: '/favorites', label: 'Favorites' },
          { href: '/alerts', label: 'Alerts' },
          { href: '/notifications', label: 'Notifications', badge: unreadCount > 0 ? unreadCount : undefined },
        ]
      : []),
  ];

  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account';

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3" aria-label="Primary">
      {navLinks.map((link) => {
        const isActive =
          pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive
                ? 'bg-white/10 text-white'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <span>{link.label}</span>
            {link.badge !== undefined && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-bold text-white leading-none">
                {link.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const accountControls = isLoading ? (
    <div className="h-10 animate-pulse rounded-lg bg-white/5" />
  ) : isAuthenticated ? (
    <div className="flex flex-col gap-2">
      <Link
        href="/notifications"
        className="relative flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white transition"
        title="Notifications"
        aria-label="Notifications"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        Notifications
        {unreadCount > 0 && (
          <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>

      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex w-full items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:border-white/30 hover:bg-white/10 transition"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-sky-400 font-bold text-[10px] text-white">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <span className="min-w-0 flex-1 truncate text-left">{displayName}</span>
          <svg
            className={`h-3 w-3 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        {dropdownOpen && (
          <div className="absolute bottom-full left-0 z-50 mb-2 w-full rounded-xl border border-white/10 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl">
            <div className="border-b border-white/10 px-3 py-2">
              <p className="text-xs font-semibold text-white truncate">{displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>

            <div className="py-1">
              <Link
                href="/alerts"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Alert Rules
              </Link>
              <Link
                href="/notifications"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link
                href="/portfolio"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Portfolio
              </Link>
              <Link
                href="/watchlists"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Watchlists
              </Link>
              <Link
                href="/favorites"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Favorites
              </Link>
              <Link
                href="/screener/saved"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Saved Screens
              </Link>
              <Link
                href="/settings/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Profile
              </Link>
              <Link
                href="/settings/preferences"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Preferences
              </Link>
              <Link
                href="/settings/security"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition"
              >
                Security
              </Link>
            </div>

            <div className="border-t border-white/10 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  void logout();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-2">
      <Link
        href="/login"
        className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white transition"
      >
        Sign In
      </Link>
      <Link
        href="/register"
        className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:from-sky-400 hover:to-indigo-500 transition"
      >
        Create Account
      </Link>
    </div>
  );

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-slate-950/80 px-4 backdrop-blur-md md:hidden">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-sky-500 to-indigo-600 font-bold text-white shadow-md shadow-sky-500/20">
            EL
          </div>
          <span className="text-base font-bold tracking-tight text-white">
            EquityLens<span className="text-sky-400">AI</span>
          </span>
        </Link>
        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-white/5 text-slate-200"
          aria-expanded={mobileNavOpen}
          aria-controls="primary-sidebar"
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {mobileNavOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </header>

      {mobileNavOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/60 md:hidden"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        id="primary-sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/10 bg-slate-950/95 backdrop-blur-md transition-transform md:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!isDesktop && !mobileNavOpen}
        inert={!isDesktop && !mobileNavOpen}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-sky-500 to-indigo-600 font-bold text-white shadow-md shadow-sky-500/20 group-hover:shadow-sky-500/40 transition">
              EL
            </div>
            <span className="text-base font-bold tracking-tight text-white">
              EquityLens<span className="text-sky-400">AI</span>
            </span>
          </Link>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-300 hover:bg-white/5 md:hidden"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {nav}

        <div className="border-t border-white/10 p-3">{accountControls}</div>
      </aside>
    </>
  );
}
