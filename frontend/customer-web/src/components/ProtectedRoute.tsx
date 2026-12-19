import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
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
      <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
        <Card className="w-full max-w-md shadow-md">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-danger-subtle text-danger-subtle-foreground">
              <ShieldAlert aria-hidden="true" className="h-5 w-5" />
            </div>
            <CardTitle>Access denied</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This portal requires the {allowedRole} role. You are currently
              signed in as {user.role}.
            </p>
            <Button type="button" onClick={() => clearSession()}>
              Sign out
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return <>{children}</>;
}
