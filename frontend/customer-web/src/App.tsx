import { Suspense, lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Skeleton } from './components/ui/skeleton';
import { Spinner } from './components/ui/spinner';
import { ensureActiveSession, registerSessionExpiredHandler } from './lib/api';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((m) => ({ default: m.HomePage })),
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })),
);
const ServiceDetailPage = lazy(() =>
  import('./pages/ServiceDetailPage').then((m) => ({
    default: m.ServiceDetailPage,
  })),
);
const BookingsPage = lazy(() =>
  import('./pages/BookingsPage').then((m) => ({ default: m.BookingsPage })),
);
const BookingDetailPage = lazy(() =>
  import('./pages/BookingDetailPage').then((m) => ({
    default: m.BookingDetailPage,
  })),
);
const InvoicePage = lazy(() =>
  import('./pages/InvoicePage').then((m) => ({ default: m.InvoicePage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AddressesPage = lazy(() =>
  import('./pages/AddressesPage').then((m) => ({ default: m.AddressesPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

const queryClient = new QueryClient();

function PageFallback() {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-12">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner size="sm" label="Loading page" />
        <span>Loading view...</span>
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    </div>
  );
}

function AuthSessionWatcher() {
  const navigate = useNavigate();

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      navigate('/login', { replace: true });
    });
    void ensureActiveSession();
    return () => {
      registerSessionExpiredHandler(null);
    };
  }, [navigate]);

  return null;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthSessionWatcher />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<HomePage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:id" element={<ServiceDetailPage />} />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute allowedRole="CUSTOMER">
                  <BookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <ProtectedRoute allowedRole="CUSTOMER">
                  <BookingDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:id/invoice"
              element={
                <ProtectedRoute allowedRole="CUSTOMER">
                  <InvoicePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRole="CUSTOMER">
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/addresses"
              element={
                <ProtectedRoute allowedRole="CUSTOMER">
                  <AddressesPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
