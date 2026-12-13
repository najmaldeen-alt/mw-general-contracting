import { useCallback, useEffect, useState } from 'react';
import { AdminAuthScreen } from './components/AdminAuthScreen.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { NotFoundPage } from './components/NotFoundPage.tsx';
import { PrivacyPage } from './components/PrivacyPage.tsx';
import { PublicFooter } from './components/PublicFooter.tsx';
import { PublicHeader } from './components/PublicHeader.tsx';
import { PublicHomePage } from './components/PublicHomePage.tsx';
import { readPublicCompanyConfig, signOutAdmin } from './src/lib/supabase-public.ts';
import type { PublicSiteConfig } from './src/shared/contracting.ts';

const DEFAULT_CONFIG: PublicSiteConfig = {
  companyName: 'مؤسسة إم دبليو للمقاولات العامة',
  companyNameEn: 'MW General Contracting',
  headOfficeAddress: '', heroImage: '', aboutImage: '', phone: '', whatsapp: '',
  officialEmail: '', primaryCity: '', serviceScope: '', licenseInfo: '', warrantyPolicy: '',
};

const BASE_PATH = import.meta.env.BASE_URL;
function normalizeRoute(pathname: string): string {
  const withoutBase = BASE_PATH !== '/' && pathname.startsWith(BASE_PATH)
    ? `/${pathname.slice(BASE_PATH.length)}`
    : pathname;
  return withoutBase.replace(/\/+$/, '') || '/';
}
function routeUrl(path: string): string {
  return path === '/' ? BASE_PATH : `${BASE_PATH}${path.replace(/^\//, '')}`;
}

export default function App() {
  const [route, setRoute] = useState<string>(() => normalizeRoute(window.location.pathname));
  const [config, setConfig] = useState<PublicSiteConfig>(DEFAULT_CONFIG);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => setRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    readPublicCompanyConfig(DEFAULT_CONFIG as unknown as Record<string, unknown>)
      .then((data) => { if (active) setConfig(data as unknown as PublicSiteConfig); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const navigate = useCallback((path: string) => {
    const target = normalizeRoute(path);
    if (window.location.pathname !== routeUrl(target)) window.history.pushState({}, '', routeUrl(target));
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleAdminAuthenticated = useCallback((token: string, email: string) => {
    setAdminToken(token); setAdminEmail(email); setAuthNotice(null);
  }, []);
  const handleAdminLogout = useCallback((notice?: string) => {
    if (adminToken) void signOutAdmin(adminToken);
    setAdminToken(null); setAdminEmail(''); setAuthNotice(notice ?? null);
  }, [adminToken]);

  if (route === '/admin' || route === '/admin.html') {
    if (!adminToken) return <AdminAuthScreen initialNotice={authNotice} onAuthenticated={handleAdminAuthenticated} onBackHome={() => navigate('/')} />;
    return <AdminDashboard token={adminToken} adminEmail={adminEmail} config={config} onConfigUpdated={setConfig} onLogout={handleAdminLogout} onBackHome={() => navigate('/')} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <PublicHeader config={config} onNavigate={navigate} currentPath={route} />
      <div className="flex-1">
        {route === '/' || route === '/index.html' ? <PublicHomePage config={config} onNavigatePrivacy={() => navigate('/privacy')} />
          : route === '/privacy' || route === '/privacy.html' ? <PrivacyPage config={config} onBackHome={() => navigate('/')} />
          : <NotFoundPage onBackHome={() => navigate('/')} />}
      </div>
      <PublicFooter config={config} onNavigate={navigate} />
    </div>
  );
}
