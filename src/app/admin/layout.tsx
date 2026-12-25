'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ToastProvider } from '@/components/ui/Toast';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login';
  const { user, isAdmin, loading: authLoading, signOut } = useAuth();

  const isAuthorized = !authLoading && user && isAdmin;
  const shouldRedirect = !authLoading && !isLoginPage && (!user || !isAdmin);

  useEffect(() => {
    if (shouldRedirect) {
      if (!user) {
        router.push('/admin/login');
      } else {
        router.push('/');
      }
    }
  }, [shouldRedirect, user, router]);

  if (shouldRedirect) {
    return null;
  }

  if (isLoginPage) {
    return <ToastProvider>{children}</ToastProvider>;
  }

  if (authLoading || !isAuthorized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--bg-primary)]">
        <div className="skeleton w-10 h-10 rounded-full" />
      </div>
    );
  }

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push('/admin/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <AdminSidebar onSignOut={handleSignOut} />
        <div className="flex-1 min-w-0 flex flex-col">
          <header
            className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 h-14 border-b backdrop-blur-md"
            style={{
              borderColor: 'var(--border-hairline)',
              background: 'var(--header-scrolled-bg)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="lg:hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] shrink-0">
                Admin
              </span>
              <span aria-hidden="true" className="lg:hidden text-[var(--border-strong)] shrink-0">/</span>
              <p className="text-xs sm:text-[13px] text-[var(--text-muted)] truncate">
                <span className="hidden sm:inline">Signed in as </span>
                <span className="text-[var(--text-primary)] font-medium">{user.email}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 w-full max-w-6xl px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-28 lg:pb-12">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
