import { useEffect } from 'react';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { keys } from '../api';
import { isUnauthorized } from '../api/client';
import RequireAuth from './RequireAuth';
import { MoodSync } from './useMood';
import WelcomePage from '../features/welcome/WelcomePage';
import AuthPage from '../features/auth/AuthPage';
import AppShell from '../components/layout/AppShell';
import DashboardPage from '../features/dashboard/DashboardPage';
import TransactionsPage from '../features/transactions/TransactionsPage';
import ClientsPage from '../features/clients/ClientsPage';
import ProfilePage from '../features/profile/ProfilePage';
import SettingsPage from '../features/settings/SettingsPage';
import AnalyticsPage from '../features/analytics/AnalyticsPage';
import AutumnOnly from '../features/analytics/AutumnOnly';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // Session expired mid-use → treat as logged out (RequireAuth sends to /login).
    onError: (error, query) => {
      if (isUnauthorized(error) && query.queryKey[0] !== keys.me[0]) {
        queryClient.setQueryData(keys.me, null);
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (count, error) => !isUnauthorized(error) && count < 2,
      refetchOnWindowFocus: true,
    },
  },
});

const TITLES = {
  '/': 'Overview',
  '/transactions': 'Transactions',
  '/clients': 'Clients',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/welcome': 'Welcome',
  '/login': 'Log in',
  '/register': 'Create account',
};

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = `${TITLES[pathname] || 'Know Your Money'} · Know Your Money`;
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <DocumentTitle />
        <MoodSync />
        <Routes>
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route
              path="analytics"
              element={
                <AutumnOnly>
                  <AnalyticsPage />
                </AutumnOnly>
              }
            />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
