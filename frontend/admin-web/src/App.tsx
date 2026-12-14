import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CategoriesPage } from './pages/CategoriesPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProvidersPage } from './pages/ProvidersPage';
import { ServicesPage } from './pages/ServicesPage';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
