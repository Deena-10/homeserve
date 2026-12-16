import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import type { Role } from '../types/auth';

interface ProtectedRouteProps {
  allowedRole: Role;
  children: ReactNode;
}

export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { accessToken, refreshToken, user, clearSession } = useAuthStore();

  if (!accessToken || !refreshToken || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Access denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            This portal requires the {allowedRole} role. You are signed in as{' '}
            {user.role}.
          </p>
          <button
            type="button"
            onClick={() => clearSession()}
            className="mt-6 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
