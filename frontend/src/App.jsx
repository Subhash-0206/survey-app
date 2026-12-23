import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/common/Layout';
import ProtectedRoute from './components/common/ProtectedRoute';
import { PageLoader } from './components/common/Common';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import NewSurveyPage from './pages/templates/NewSurveyPage';
import TemplatesPage from './pages/templates/TemplatesPage';
import ProfilePage from './pages/profile/ProfilePage';
import TakeSurveyPage from './pages/take/TakeSurveyPage';
import ThankYouPage from './pages/take/ThankYouPage';
import NotFoundPage from './pages/NotFoundPage';

// Heavier pages (charts, drag and drop) load on demand.
const BuilderPage = lazy(() => import('./pages/builder/BuilderPage'));
const SettingsPage = lazy(() => import('./pages/builder/SettingsPage'));
const ResultsPage = lazy(() => import('./pages/results/ResultsPage'));
const ResponsesPage = lazy(() => import('./pages/results/ResponsesPage'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/s/:slug" element={<TakeSurveyPage />} />
        <Route path="/s/:slug/thank-you" element={<ThankYouPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/surveys/new" element={<NewSurveyPage />} />
            <Route path="/surveys/:id/edit" element={<BuilderPage />} />
            <Route path="/surveys/:id/settings" element={<SettingsPage />} />
            <Route path="/surveys/:id/results" element={<ResultsPage />} />
            <Route path="/surveys/:id/responses" element={<ResponsesPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route element={<Layout />}>
            <Route path="/admin/*" element={<AdminPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
