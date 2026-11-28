import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { RoleGuard } from '../components/auth/RoleGuard';
import { AppShell } from '../components/layout/AppShell';
import { ROUTES } from '../config/navigation';
import { AuthPage } from '../pages/AuthPage';
import { DiscoverPage } from '../pages/DiscoverPage';
import { FieldsPage } from '../pages/FieldsPage';
import { HomePage } from '../pages/HomePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { OpportunitiesPage } from '../pages/OpportunitiesPage';
import { OpportunityDetailPage } from '../pages/OpportunityDetailPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RoadmapPage } from '../pages/RoadmapPage';
import { AdminPortalPage, OrganiserPortalPage } from '../pages/RolePortalPages';
import { WorkspacePage } from '../pages/WorkspacePage';
import { ScrollToTop } from './ScrollToTop';

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<AppShell />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.FIELDS} element={<FieldsPage />} />
          <Route path={ROUTES.OPPORTUNITIES} element={<OpportunitiesPage />} />
          <Route
            path={ROUTES.OPPORTUNITY_DETAIL}
            element={<OpportunityDetailPage />}
          />
          <Route path={ROUTES.ROADMAP} element={<RoadmapPage />} />
          <Route path={ROUTES.DISCOVER} element={<DiscoverPage />} />
          <Route path={ROUTES.AUTH} element={<AuthPage />} />

          <Route
            path={ROUTES.ONBOARDING}
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PROFILE}
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.WORKSPACE}
            element={
              <ProtectedRoute>
                <WorkspacePage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ORGANISER}
            element={
              <ProtectedRoute>
                <RoleGuard requiredRole="active-organiser">
                  <OrganiserPortalPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN}
            element={
              <ProtectedRoute>
                <RoleGuard requiredRole="admin">
                  <AdminPortalPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
