import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ensureActiveSession, registerSessionExpiredHandler } from './lib/api';
import { CategoriesPage } from './pages/CategoriesPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProvidersPage } from './pages/ProvidersPage';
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
          <Route
            path="/"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <HomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/catalog/categories"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <CategoriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/catalog/services"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <ServicesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/providers"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <ProvidersPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
