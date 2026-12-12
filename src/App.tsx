import React, { Suspense } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VeriHireProvider, useVeriHire } from './context/VeriHireContext';
import { LandingPage } from './pages/LandingPage';

const AuthPage = React.lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const RoleSelectionPage = React.lazy(() => import('./pages/RoleSelectionPage').then((m) => ({ default: m.RoleSelectionPage })));
const CandidateDashboard = React.lazy(() => import('./pages/CandidateDashboard').then((m) => ({ default: m.CandidateDashboard })));
const HrDashboard = React.lazy(() => import('./pages/HrDashboard').then((m) => ({ default: m.HrDashboard })));
const CompanyDashboard = React.lazy(() => import('./pages/CompanyDashboard').then((m) => ({ default: m.CompanyDashboard })));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const OfferUploadPage = React.lazy(() => import('./pages/OfferUploadPage').then((m) => ({ default: m.OfferUploadPage })));
const VerificationResultsPage = React.lazy(() => import('./pages/VerificationResultsPage').then((m) => ({ default: m.VerificationResultsPage })));
const DocumentComparisonPage = React.lazy(() => import('./pages/DocumentComparisonPage').then((m) => ({ default: m.DocumentComparisonPage })));
const CompanyVerificationPage = React.lazy(() => import('./pages/CompanyVerificationPage').then((m) => ({ default: m.CompanyVerificationPage })));
const CompensationVaultPage = React.lazy(() => import('./pages/CompensationVaultPage').then((m) => ({ default: m.CompensationVaultPage })));
const ConsentManagementPage = React.lazy(() => import('./pages/ConsentManagementPage').then((m) => ({ default: m.ConsentManagementPage })));
const FraudReportingPage = React.lazy(() => import('./pages/FraudReportingPage').then((m) => ({ default: m.FraudReportingPage })));
const TrustRegistryPage = React.lazy(() => import('./pages/TrustRegistryPage').then((m) => ({ default: m.TrustRegistryPage })));
const QrVerificationPage = React.lazy(() => import('./pages/QrVerificationPage').then((m) => ({ default: m.QrVerificationPage })));
const NotificationsPage = React.lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const ProfilePage = React.lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = React.lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const LegalPage = React.lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })));
const DuplicateDetectionPage = React.lazy(() => import('./pages/DuplicateDetectionPage').then((m) => ({ default: m.DuplicateDetectionPage })));
const ActivityHistoryPage = React.lazy(() => import('./pages/ActivityHistoryPage').then((m) => ({ default: m.ActivityHistoryPage })));
const AdaptionLabPage = React.lazy(() => import('./pages/AdaptionLabPage').then((m) => ({ default: m.AdaptionLabPage })));

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-[#F5F3EA] flex items-center justify-center">
    <div className="font-mono text-xs uppercase tracking-widest text-[#111A35]/60">
      Loading VeriHire…
    </div>
  </div>
);

const AppRouter: React.FC = () => {
  const { mode, authReady, currentUser, currentPath } = useVeriHire();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] flex items-center justify-center font-mono text-xs uppercase tracking-widest">
        Initializing VeriHire Trust Infrastructure...
      </div>
    );
  }

  // Public routes accessible even when unauthenticated
  if (currentPath === '/' || currentPath === '') {
    return <LandingPage />;
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      {currentPath === '/auth' && <AuthPage />}
      {currentPath === '/trust-registry' && <TrustRegistryPage />}
      {currentPath === '/legal' && <LegalPage />}
      {(currentPath === '/verify-qr' || currentPath.startsWith('/verify-qr/')) && (
        <QrVerificationPage
          tokenParam={currentPath.startsWith('/verify-qr/') ? currentPath.slice('/verify-qr/'.length) : undefined}
        />
      )}

      {/* Protected workspace routes redirect to AuthPage if unauthenticated */}
      {mode === 'unauthenticated' && currentPath !== '/auth' && <AuthPage />}

      {mode !== 'unauthenticated' && currentPath === '/onboarding/role' && <RoleSelectionPage />}
      {mode !== 'unauthenticated' && currentPath === '/dashboard/candidate' && <CandidateDashboard />}
      {mode !== 'unauthenticated' && currentPath === '/dashboard/hr' && <HrDashboard />}
      {mode !== 'unauthenticated' && currentPath === '/dashboard/company' && <CompanyDashboard />}
      {mode !== 'unauthenticated' && currentPath === '/dashboard/admin' && (
        currentUser?.role === 'admin' ? <AdminDashboard /> : <CandidateDashboard />
      )}
      {mode !== 'unauthenticated' && currentPath === '/verify/upload' && <OfferUploadPage />}
      {mode !== 'unauthenticated' && (currentPath === '/verify/results' || currentPath.startsWith('/verify/results/')) && (
        <VerificationResultsPage
          offerIdParam={currentPath.startsWith('/verify/results/') ? currentPath.slice('/verify/results/'.length) : undefined}
        />
      )}
      {mode !== 'unauthenticated' && currentPath === '/lab' && (
        currentUser?.role === 'admin' ? <AdaptionLabPage /> : <CandidateDashboard />
      )}
      {mode !== 'unauthenticated' && currentPath === '/duplicates' && <DuplicateDetectionPage />}
      {mode !== 'unauthenticated' && currentPath === '/activity' && <ActivityHistoryPage />}
      {mode !== 'unauthenticated' && currentPath === '/compare' && <DocumentComparisonPage />}
      {mode !== 'unauthenticated' && currentPath === '/companies' && <CompanyVerificationPage />}
      {mode !== 'unauthenticated' && currentPath === '/compensation' && <CompensationVaultPage />}
      {mode !== 'unauthenticated' && currentPath === '/consent' && <ConsentManagementPage />}
      {mode !== 'unauthenticated' && currentPath === '/fraud-reports' && <FraudReportingPage />}
      {mode !== 'unauthenticated' && currentPath === '/notifications' && <NotificationsPage />}
      {mode !== 'unauthenticated' && currentPath === '/profile' && <ProfilePage />}
      {mode !== 'unauthenticated' && currentPath === '/settings' && <SettingsPage />}

      {/* Default fallback to active user's role dashboard */}
      {mode !== 'unauthenticated' &&
        ![
          '/onboarding/role',
          '/dashboard/candidate',
          '/dashboard/hr',
          '/dashboard/company',
          '/dashboard/admin',
          '/lab',
          '/verify/upload',
          '/verify/results',
          '/duplicates',
          '/activity',
          '/compare',
          '/companies',
          '/compensation',
          '/consent',
          '/fraud-reports',
          '/notifications',
          '/profile',
          '/settings',
        ].some((p) => currentPath === p || currentPath.startsWith(`${p}/`)) &&
        (currentUser?.role === 'hr' ? <HrDashboard />
          : currentUser?.role === 'company_admin' ? <CompanyDashboard />
            : currentUser?.role === 'admin' ? <AdminDashboard />
              : <CandidateDashboard />)}
    </Suspense>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <VeriHireProvider>
        <AppRouter />
      </VeriHireProvider>
    </ErrorBoundary>
  );
}
