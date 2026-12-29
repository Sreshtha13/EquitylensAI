'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

type RequireAuthProps = {
  children: ReactNode;
  redirectTo?: string;
  loadingFallback?: ReactNode;
};

export function RequireAuth({
  children,
  redirectTo,
  loadingFallback,
}: RequireAuthProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const returnPath = redirectTo ?? (typeof window !== 'undefined' ? window.location.pathname : '/');

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(returnPath)}`);
    }
  }, [isAuthenticated, isLoading, router, returnPath]);

  if (isLoading) {
    return (
      loadingFallback ?? (
        <AuthGateShell>
          <AuthSpinner />
        </AuthGateShell>
      )
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthGateShell>
        <p className="text-sm text-slate-400">Redirecting to sign in…</p>
        <Link href={`/login?redirect=${encodeURIComponent(returnPath)}`} className="mt-2 text-sky-400 text-xs">
          Continue manually
        </Link>
      </AuthGateShell>
    );
  }

  return <>{children}</>;
}

function AuthGateShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
      {children}
    </main>
  );
}

function AuthSpinner() {
  return (
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-500 border-t-transparent" />
  );
}