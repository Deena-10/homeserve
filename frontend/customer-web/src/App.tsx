import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ensureActiveSession, registerSessionExpiredHandler } from './lib/api';
import { AddressesPage } from './pages/AddressesPage';
import { BookingDetailPage } from './pages/BookingDetailPage';
import { BookingsPage } from './pages/BookingsPage';
import { HomePage } from './pages/HomePage';
import { InvoicePage } from './pages/InvoicePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ServicesPage } from './pages/ServicesPage';

const queryClient = new QueryClient();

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
      </BrowserRouter>
    </QueryClientProvider>
  );
}
