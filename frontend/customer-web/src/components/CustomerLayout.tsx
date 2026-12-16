import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ensureActiveSession } from '../lib/api';
import { logoutSession } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';

interface CustomerLayoutProps {
  children: ReactNode;
}

export function CustomerLayout({ children }: CustomerLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const {
    accessToken,
    refreshToken,
    user,
    transientAuthError,
    setTransientAuthError,
    clearSession,
  } = useAuthStore();
  const hasSession = Boolean(accessToken && refreshToken && user);
  const [signingOut, setSigningOut] = useState(false);

  const handleRetrySession = async () => {
    setTransientAuthError(null);
    const ok = await ensureActiveSession();
    if (ok) {
      await queryClient.invalidateQueries();
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutSession(refreshToken);
    } catch {
      // Clear local session even if token revocation fails
    } finally {
      clearSession();
      setSigningOut(false);
      navigate('/login', { replace: true });
    }
  };

  const navLinkClass = (path: string) =>
    location.pathname === path
      ? 'rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white'
      : 'rounded-md px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm font-bold text-slate-900">
              HomeServe
            </Link>
            <nav className="flex items-center gap-1" aria-label="Customer">
              <Link to="/" className={navLinkClass('/')}>
                Home
              </Link>
              <Link to="/services" className={navLinkClass('/services')}>
                Services
              </Link>
              {hasSession && (
                <>
                  <Link to="/bookings" className={navLinkClass('/bookings')}>
                    Bookings
                  </Link>
                  <Link to="/profile" className={navLinkClass('/profile')}>
                    Profile
                  </Link>
                  <Link to="/addresses" className={navLinkClass('/addresses')}>
                    Addresses
                  </Link>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {hasSession && user ? (
              <>
                <span className="hidden text-xs text-slate-600 sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => {
                    void handleLogout();
                  }}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  {signingOut ? 'Logging out...' : 'Logout'}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        {transientAuthError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <span>{transientAuthError}</span>
            <button
              type="button"
              onClick={() => {
                void handleRetrySession();
              }}
              className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-700"
            >
              Retry
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
