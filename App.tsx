import { useCallback, useEffect, useState } from 'react';
import { AdminAuthScreen } from './components/AdminAuthScreen.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { NotFoundPage } from './components/NotFoundPage.tsx';
import { PrivacyPage } from './components/PrivacyPage.tsx';
import { PublicFooter } from './components/PublicFooter.tsx';
import { PublicHeader } from './components/PublicHeader.tsx';
import { PublicHomePage } from './components/PublicHomePage.tsx';
import type { PublicSiteConfig } from './src/shared/contracting.ts';

const DEFAULT_CONFIG: PublicSiteConfig = {
  companyName: 'مؤسسة إم دبليو للمقاولات العامة',
  companyNameEn: 'MW General Contracting',
  headOfficeAddress: '',
  headOfficeLat: null,
  headOfficeLng: null,
  headOfficePlaceId: '',
  heroImage: '',
  aboutImage: '',
  phone: '',
  whatsapp: '',
  officialEmail: '',
  primaryCity: '',
  serviceScope: '',
  licenseInfo: '',
  warrantyPolicy: '',
};

function normalizeRoute(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean;
}

export default function App() {
  const [route, setRoute] = useState<string>(() => normalizeRoute(window.location.pathname));
  const [config, setConfig] = useState<PublicSiteConfig>(DEFAULT_CONFIG);

  // Admin auth token stays strictly in React memory (never persisted to localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical' }));
    canonical.href = window.location.origin + window.location.pathname;
    document.getElementById('mw-organization-schema')?.remove();
    const schema = document.createElement('script');
    schema.id = 'mw-organization-schema';
    schema.type = 'application/ld+json';
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'GeneralContractor',
      name: config.companyName,
      alternateName: config.companyNameEn,
      url: window.location.origin,
      telephone: config.phone || undefined,
      email: config.officialEmail || undefined,
      address: config.headOfficeAddress ? { '@type': 'PostalAddress', streetAddress: config.headOfficeAddress, addressLocality: config.primaryCity || undefined, addressCountry: 'SA' } : undefined,
      areaServed: config.serviceScope || config.primaryCity || undefined,
    });
    document.head.appendChild(schema);
  }, [config]);

  useEffect(() => {
    fetch('/api/public/config')
      .then((res) => res.json())
      .then((data: { config?: PublicSiteConfig }) => {
        if (data.config) {
          setConfig({ ...DEFAULT_CONFIG, ...data.config });
        }
      })
      .catch(() => {
        // Keep default company name when offline/unreached
      });
  }, []);

  const navigate = useCallback((path: string) => {
    const target = normalizeRoute(path);
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleAdminAuthenticated = useCallback((token: string, email: string) => {
    setAdminToken(token);
    setAdminEmail(email);
    setAuthNotice(null);
  }, []);

  const handleAdminLogout = useCallback((notice?: string) => {
    setAdminToken(null);
    setAdminEmail('');
    setAuthNotice(notice ?? null);
  }, []);

  if (route === '/admin' || route === '/admin.html') {
    if (!adminToken) {
      return (
        <AdminAuthScreen
          initialNotice={authNotice}
          onAuthenticated={handleAdminAuthenticated}
          onBackHome={() => navigate('/')}
        />
      );
    }
    return (
      <AdminDashboard
        token={adminToken}
        adminEmail={adminEmail}
        config={config}
        onConfigUpdated={setConfig}
        onLogout={handleAdminLogout}
        onBackHome={() => navigate('/')}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <PublicHeader config={config} onNavigate={navigate} currentPath={route} />

      <div className="flex-1">
        {route === '/' || route === '/index.html' ? (
          <PublicHomePage config={config} onNavigatePrivacy={() => navigate('/privacy')} />
        ) : route === '/privacy' || route === '/privacy.html' ? (
          <PrivacyPage config={config} onBackHome={() => navigate('/')} />
        ) : (
          <NotFoundPage onBackHome={() => navigate('/')} />
        )}
      </div>

      <PublicFooter config={config} onNavigate={navigate} />
    </div>
  );
}
