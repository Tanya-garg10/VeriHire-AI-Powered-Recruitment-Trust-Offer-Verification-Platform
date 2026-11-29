import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  FileUp,
  FileText,
  Fingerprint,
  Wallet,
  Building2,
  AlertOctagon,
  BookOpenCheck,
  History,
  Settings,
  KeyRound,
  QrCode,
  Bell,
  HelpCircle,
  Search,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  LogOut,
  Menu,
  X,
  RotateCcw,
  User,
  GitCompare,
  ShieldCheck,
} from 'lucide-react';
import { useVeriHire } from '../context/VeriHireContext';
import { VeriHireLogo } from './VeriHireLogo';
import { NotificationPanel } from './ui/NotificationPanel';
import { UserRole } from '../types/verihire';

interface WorkspaceLayoutProps {
  title: string;
  subtitle?: string;
  breadcrumb: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  title,
  subtitle,
  breadcrumb,
  headerAction,
  children,
}) => {
  const {
    mode,
    currentUser,
    currentPath,
    navigate,
    notifications,
    offerDocuments,
    companies,
    trustRegistry,
    markNotificationRead,
    markAllNotificationsRead,
    switchDemoPersona,
    resetDemoSandbox,
    signOutSession,
  } = useVeriHire();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const role = currentUser?.role || 'candidate';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const dashboardPath =
    role === 'hr'
      ? '/dashboard/hr'
      : role === 'company_admin'
        ? '/dashboard/company'
        : role === 'admin'
          ? '/dashboard/admin'
          : '/dashboard/candidate';

  const primaryNavItems = [
    { label: 'Overview', path: dashboardPath, icon: LayoutDashboard },
    { label: 'Verify Offer', path: '/verify/upload', icon: FileUp },
    { label: 'My Documents', path: '/verify/results', icon: FileText },
    { label: 'Duplicate Detection', path: '/duplicates', icon: Fingerprint },
    { label: 'Compensation Vault', path: '/compensation', icon: Wallet },
    { label: 'Company Verification', path: '/companies', icon: Building2 },
    { label: 'Fraud Reports', path: '/fraud-reports', icon: AlertOctagon },
    { label: 'Trust Registry', path: '/trust-registry', icon: BookOpenCheck },
    { label: 'Activity History', path: '/activity', icon: History },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  const utilityNavItems = [
    { label: 'Compare Offers', path: '/compare', icon: GitCompare },
    { label: 'Consent Controls', path: '/consent', icon: KeyRound },
    { label: 'QR Verification', path: '/verify-qr', icon: QrCode },
  ];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; sub: string; path: string }> = [];

    offerDocuments.forEach((o) => {
      if (
        o.fileName.toLowerCase().includes(q) ||
        (o.companyName || '').toLowerCase().includes(q) ||
        (o.designation || '').toLowerCase().includes(q)
      ) {
        results.push({
          label: o.companyName || o.fileName,
          sub: `Offer · ${o.designation || 'Document'}`,
          path: `/verify/results/${o.id}`,
        });
      }
    });

    companies.forEach((c) => {
      if (c.legalName.toLowerCase().includes(q) || c.corporateDomain.toLowerCase().includes(q)) {
        results.push({
          label: c.legalName,
          sub: `Company · ${c.corporateDomain}`,
          path: '/companies',
        });
      }
    });

    trustRegistry.forEach((t) => {
      if (t.entityName.toLowerCase().includes(q) || (t.domain || '').toLowerCase().includes(q)) {
        results.push({
          label: t.entityName,
          sub: `Trust Registry · ${t.reviewStatus.replace(/_/g, ' ')}`,
          path: '/trust-registry',
        });
      }
    });

    return results.slice(0, 6);
  }, [searchQuery, offerDocuments, companies, trustRegistry]);

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
    setSearchFocused(false);
  };

  const initials = (currentUser?.displayName || 'VH')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const renderSidebarContent = (isCollapsed = false) => (
    <div className="flex flex-col h-full bg-[#111A35] text-[#F5F3EA]">
      <div className="h-16 px-4 border-b border-[#F5F3EA]/15 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="text-left focus:outline-none overflow-hidden"
        >
          <VeriHireLogo size="sm" variant="light" showWordmark={!isCollapsed} />
        </button>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:inline-flex p-1.5 rounded-sm text-[#F5F3EA]/70 hover:text-[#111A35] hover:bg-[#C5F36A] transition-colors shrink-0"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-[#F5F3EA]/70 hover:text-[#C5F36A] rounded-sm"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        <div className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#F5F3EA]/50">
              Platform
            </div>
          )}
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              currentPath === item.path ||
              (item.path !== '/' && currentPath.startsWith(`${item.path}/`));
            return (
              <button
                key={item.path}
                type="button"
                title={isCollapsed ? item.label : undefined}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2 rounded-sm text-[13px] transition-all ${
                  active
                    ? 'bg-[#C5F36A] text-[#111A35] font-bold border border-[#111A35] shadow-[2px_2px_0px_#FFFFFF]'
                    : 'text-[#F5F3EA]/80 font-medium hover:bg-[#F5F3EA]/10 hover:text-[#FFFFFF] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#111A35]' : 'text-[#C5F36A]/85'}`} />
                  {!isCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-3 border-t border-[#F5F3EA]/15">
          {!isCollapsed && (
            <div className="px-3 mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#F5F3EA]/50">
              Tools
            </div>
          )}
          {utilityNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              currentPath === item.path ||
              (item.path !== '/' && currentPath.startsWith(`${item.path}/`));
            return (
              <button
                key={item.path}
                type="button"
                title={isCollapsed ? item.label : undefined}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2 rounded-sm text-[13px] transition-all ${
                  active
                    ? 'bg-[#C5F36A] text-[#111A35] font-bold border border-[#111A35] shadow-[2px_2px_0px_#FFFFFF]'
                    : 'text-[#F5F3EA]/80 font-medium hover:bg-[#F5F3EA]/10 hover:text-[#FFFFFF] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#111A35]' : 'text-[#DCD6FF]'}`} />
                  {!isCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="p-3 border-t border-[#F5F3EA]/15 space-y-2.5">
        {!isCollapsed && currentUser && (
          <div className="px-3 py-2 rounded-sm bg-[#FFFFFF]/8 border border-[#F5F3EA]/15 text-xs">
            <div className="font-bold text-[#F5F3EA] truncate">{currentUser.displayName}</div>
            <div className="font-mono text-[10px] text-[#C5F36A] truncate uppercase mt-0.5">
              {role.replace(/_/g, ' ')} · {mode === 'demo' ? 'Sandbox' : 'Live'}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => void signOutSession()}
          title={isCollapsed ? (mode === 'demo' ? 'Exit Demo' : 'Sign Out') : undefined}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-sm border border-[#F5F3EA]/25 text-xs font-semibold text-[#F5F3EA] hover:bg-[#C5F36A] hover:text-[#111A35] hover:border-[#111A35] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!isCollapsed && <span>{mode === 'demo' ? 'Exit Demo' : 'Sign Out'}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F3EA] text-[#111A35] flex pb-16 lg:pb-0">
      {/* Midnight Blue Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#111A35] bg-[#111A35] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Mobile Slide Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#111A35]/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 bg-[#111A35] border-r border-[#111A35] h-full">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Warm Ivory Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {mode === 'demo' && (
          <div className="bg-[#DCD6FF] border-b border-[#111A35] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#111A35]">
              <span className="px-2 py-0.5 rounded-sm bg-[#C5F36A] border border-[#111A35] font-mono font-bold uppercase text-[10px]">
                Interactive Sandbox
              </span>
              <span className="font-medium">Switch persona to inspect role-based views:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['candidate', 'hr', 'company_admin', 'admin'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => switchDemoPersona(r)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold border border-[#111A35] transition-colors whitespace-nowrap shrink-0 ${
                    role === r
                      ? 'bg-[#345BFF] text-white shadow-[2px_2px_0px_#111A35]'
                      : 'bg-[#FFFFFF] text-[#111A35] hover:bg-[#C5F36A]'
                  }`}
                >
                  {r === 'company_admin'
                    ? 'Company Admin'
                    : r === 'hr'
                      ? 'HR / Recruiter'
                      : r === 'admin'
                        ? 'Trust Admin'
                        : 'Candidate'}
                </button>
              ))}
              <button
                type="button"
                onClick={resetDemoSandbox}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-semibold bg-[#F5F3EA] border border-[#111A35] text-[#111A35] hover:bg-[#C5F36A] transition-colors"
                title="Reset demo data"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>
        )}

        {/* Top Navbar */}
        <header className="h-16 px-4 sm:px-8 border-b border-[#111A35] bg-[#F5F3EA]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-sm border border-[#111A35] bg-[#FFFFFF] text-[#111A35]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#111A35]/65 truncate">
              <button
                type="button"
                onClick={() => navigate(dashboardPath)}
                className="font-mono font-bold uppercase tracking-wider hover:text-[#345BFF] transition-colors"
              >
                VeriHire
              </button>
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#111A35]/40" />
              <span className="text-[#111A35] font-semibold truncate">{breadcrumb}</span>
            </div>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-sm hidden md:block">
            <Search className="w-3.5 h-3.5 text-[#111A35]/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search offers, companies, or registry..."
              className="w-full pl-9 pr-3 py-1.5 rounded-sm vh-input text-xs"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 vh-surface-elevated rounded-sm overflow-hidden z-50">
                {searchResults.length > 0 ? (
                  <div className="divide-y divide-[#111A35]/15">
                    {searchResults.map((res, idx) => (
                      <button
                        key={`${res.path}-${idx}`}
                        type="button"
                        onMouseDown={() => handleNav(res.path)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#C5F36A]/35 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111A35] truncate">{res.label}</div>
                          <div className="text-[11px] text-[#111A35]/65 truncate">{res.sub}</div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#111A35] shrink-0" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 text-xs text-[#111A35]/65">No matching records found.</div>
                )}
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(!helpOpen);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="p-2 rounded-sm border border-[#111A35] bg-[#FFFFFF] text-[#111A35] hover:bg-[#C5F36A] transition-colors"
                aria-label="Trust Methodology Help"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              {helpOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setHelpOpen(false)} />
                  <div className="absolute right-0 mt-2 w-72 z-50 vh-surface-elevated rounded-sm p-4 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[#111A35]">
                      <ShieldCheck className="w-4 h-4 text-[#345BFF]" />
                      <span>How VeriHire Scoring Works</span>
                    </div>
                    <p className="text-[#111A35]/75 leading-relaxed">
                      AI detects structural, formatting, and duplicate patterns. Official offer authenticity is only established once an authorized company HR representative confirms the record.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setHelpOpen(false);
                        navigate('/legal');
                      }}
                      className="text-[#345BFF] hover:underline font-semibold"
                    >
                      Read Governance & Privacy →
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setHelpOpen(false);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-sm border border-[#111A35] bg-[#FFFFFF] text-[#111A35] hover:bg-[#C5F36A] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-sm border border-[#111A35] bg-[#C5F36A] text-[#111A35] font-mono text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              <NotificationPanel
                open={notifOpen}
                notifications={notifications}
                onClose={() => setNotifOpen(false)}
                onMarkRead={(id) => void markNotificationRead(id)}
                onMarkAllRead={() => void markAllNotificationsRead()}
                onNavigate={navigate}
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotifOpen(false);
                  setHelpOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-sm border border-[#111A35] bg-[#FFFFFF] hover:bg-[#DCD6FF] transition-colors"
              >
                <div className="w-7 h-7 rounded-sm bg-[#111A35] text-[#C5F36A] font-mono text-xs font-bold flex items-center justify-center">
                  {initials}
                </div>
                <span className="hidden sm:block text-xs font-bold text-[#111A35] max-w-[110px] truncate">
                  {currentUser?.displayName?.split(' ')[0] || 'Account'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#111A35]/70" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 z-50 vh-surface-elevated rounded-sm overflow-hidden text-xs">
                    <div className="px-4 py-3 bg-[#F5F3EA] border-b border-[#111A35]">
                      <div className="font-bold text-[#111A35] truncate">{currentUser?.displayName}</div>
                      <div className="text-[11px] font-mono text-[#111A35]/65 truncate">{currentUser?.email}</div>
                    </div>
                    <div className="p-1.5 space-y-0.5 bg-[#FFFFFF]">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigate('/profile');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-sm font-medium text-[#111A35] hover:bg-[#C5F36A]/45"
                      >
                        <User className="w-3.5 h-3.5 text-[#345BFF]" />
                        <span>Profile & Identity</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          navigate('/settings');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-sm font-medium text-[#111A35] hover:bg-[#C5F36A]/45"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#345BFF]" />
                        <span>Workspace Settings</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void signOutSession();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-sm font-semibold text-[#D91E36] hover:bg-[#FFE4E8]"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{mode === 'demo' ? 'Exit Sandbox' : 'Sign Out'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <motion.main
          key={currentPath}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 px-4 sm:px-8 py-7 max-w-7xl w-full mx-auto"
        >
          <div className="mb-7 pb-5 border-b border-[#111A35]/20 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#111A35] tracking-tight leading-[1.08]">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#111A35]/70 mt-1.5 max-w-2xl">{subtitle}</p>
              )}
            </div>
            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
          {children}
        </motion.main>
      </div>

      {/* Compact Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#111A35] border-t border-[#111A35] px-2 py-1.5 flex items-center justify-around">
        {[
          { label: 'Overview', path: dashboardPath, icon: LayoutDashboard },
          { label: 'Verify', path: '/verify/upload', icon: FileUp },
          { label: 'Vault', path: '/compensation', icon: Wallet },
          { label: 'Registry', path: '/trust-registry', icon: BookOpenCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = currentPath === item.path || currentPath.startsWith(`${item.path}/`);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-sm text-[10px] font-semibold ${
                active ? 'text-[#C5F36A]' : 'text-[#F5F3EA]/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-sm text-[10px] font-semibold text-[#F5F3EA]/70"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
