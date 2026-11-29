import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { VeriHireProvider, useVeriHire } from './context/VeriHireContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { RoleSelectionPage } from './pages/RoleSelectionPage';
import { CandidateDashboard } from './pages/CandidateDashboard';
import { HrDashboard } from './pages/HrDashboard';
import { CompanyDashboard } from './pages/CompanyDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { OfferUploadPage } from './pages/OfferUploadPage';
import { VerificationResultsPage } from './pages/VerificationResultsPage';
import { DocumentComparisonPage } from './pages/DocumentComparisonPage';
import { CompanyVerificationPage } from './pages/CompanyVerificationPage';
import { CompensationVaultPage } from './pages/CompensationVaultPage';
import { ConsentManagementPage } from './pages/ConsentManagementPage';
import { FraudReportingPage } from './pages/FraudReportingPage';
import { TrustRegistryPage } from './pages/TrustRegistryPage';
import { QrVerificationPage } from './pages/QrVerificationPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { LegalPage } from './pages/LegalPage';
import { DuplicateDetectionPage } from './pages/DuplicateDetectionPage';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage';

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
  if (currentPath === '/auth') {
    return <AuthPage />;
  }
  if (currentPath === '/trust-registry') {
    return <TrustRegistryPage />;
  }
  if (currentPath === '/legal') {
    return <LegalPage />;
  }
  if (currentPath === '/verify-qr' || currentPath.startsWith('/verify-qr/')) {
    const token = currentPath.startsWith('/verify-qr/') ? currentPath.slice('/verify-qr/'.length) : undefined;
    return <QrVerificationPage tokenParam={token} />;
  }

  // Protected workspace routes redirect to AuthPage if unauthenticated
  if (mode === 'unauthenticated') {
    return <AuthPage />;
  }

  if (currentPath === '/onboarding/role') {
    return <RoleSelectionPage />;
  }
  if (currentPath === '/dashboard/candidate') {
    return <CandidateDashboard />;
  }
  if (currentPath === '/dashboard/hr') {
    return <HrDashboard />;
  }
  if (currentPath === '/dashboard/company') {
    return <CompanyDashboard />;
  }
  if (currentPath === '/dashboard/admin') {
    return currentUser?.role === 'admin' ? <AdminDashboard /> : <CandidateDashboard />;
  }
  if (currentPath === '/verify/upload') {
    return <OfferUploadPage />;
  }
  if (currentPath === '/verify/results' || currentPath.startsWith('/verify/results/')) {
    const offerId = currentPath.startsWith('/verify/results/') ? currentPath.slice('/verify/results/'.length) : undefined;
    return <VerificationResultsPage offerIdParam={offerId} />;
  }
  if (currentPath === '/duplicates') {
    return <DuplicateDetectionPage />;
  }
  if (currentPath === '/activity') {
    return <ActivityHistoryPage />;
  }
  if (currentPath === '/compare') {
    return <DocumentComparisonPage />;
  }
  if (currentPath === '/companies') {
    return <CompanyVerificationPage />;
  }
  if (currentPath === '/compensation') {
    return <CompensationVaultPage />;
  }
  if (currentPath === '/consent') {
    return <ConsentManagementPage />;
  }
  if (currentPath === '/fraud-reports') {
    return <FraudReportingPage />;
  }
  if (currentPath === '/notifications') {
    return <NotificationsPage />;
  }
  if (currentPath === '/profile') {
    return <ProfilePage />;
  }
  if (currentPath === '/settings') {
    return <SettingsPage />;
  }

  // Default fallback to active user's role dashboard
  if (currentUser?.role === 'hr') return <HrDashboard />;
  if (currentUser?.role === 'company_admin') return <CompanyDashboard />;
  if (currentUser?.role === 'admin') return <AdminDashboard />;
  return <CandidateDashboard />;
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
