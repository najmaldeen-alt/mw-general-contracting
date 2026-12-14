import { Menu, MessageCircle, Phone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PublicSiteConfig } from '../src/shared/contracting.ts';
import { buildClientWhatsAppUrl, buildTelUrl } from '../src/shared/validation.ts';
import { MwMonogram } from './MwMonogram.tsx';

interface PublicHeaderProps {
  config: PublicSiteConfig;
  onNavigate: (path: string) => void;
  currentPath: string;
}

const NAV_LINKS = [
  { href: '#hero', label: 'الرئيسية' },
  { href: '#about', label: 'من نحن' },
  { href: '#services', label: 'الخدمات' },
  { href: '#projects', label: 'أعمالنا' },
  { href: '#warranty', label: 'الضمان' },
  { href: '/privacy', label: 'سياسة الخصوصية', isRoute: true },
];

export function PublicHeader({ config, onNavigate, currentPath }: PublicHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleLinkClick = (href: string, isRoute?: boolean) => {
    setMobileOpen(false);
    if (isRoute) {
      onNavigate(href);
      return;
    }
    if (currentPath !== '/') {
      onNavigate('/');
      setTimeout(() => {
        const el = document.querySelector(href);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    const el = document.querySelector(href);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const whatsappUrl = buildClientWhatsAppUrl(config.whatsapp);
  const telUrl = buildTelUrl(config.phone);

  return (
    <header className="sticky top-0 z-40 border-b border-[#C89B3C]/25 bg-[#0B172A]/95 text-slate-100 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('#hero');
          }}
          className="flex items-center gap-3 text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C89B3C] sm:text-lg"
        >
          <MwMonogram size={40} />
          <span>{config.companyName}</span>
        </a>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.href, item.isRoute);
              }}
              className="relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#E2BC63] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C89B3C]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 Primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('#quote-form')}
            className="hidden sm:inline-flex items-center justify-center mw-btn-brass rounded-lg px-4 py-2 text-sm font-semibold text-[#0B172A] transition-colors hover:bg-[#D6AC50] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            طلب عرض سعر
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 text-slate-200 transition-colors hover:border-[#C89B3C] hover:text-white md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89B3C]"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="قائمة الجوال"
          className="border-t border-slate-800 bg-[#0B172A] px-4 pb-5 pt-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.href, item.isRoute);
                }}
                className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-base font-medium text-slate-200 transition-colors hover:bg-slate-800/80 hover:text-[#E2BC63]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => handleLinkClick('#quote-form')}
              className="inline-flex min-h-[44px] w-full items-center justify-center mw-btn-brass rounded-lg px-4 py-2.5 text-sm font-bold text-[#0B172A] transition-colors hover:bg-[#D6AC50]"
            >
              طلب عرض سعر
            </button>

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-sm font-semibold text-emerald-300"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>تواصل عبر واتساب</span>
              </a>
            )}

            {telUrl && (
              <a
                href={telUrl}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>اتصال مباشر</span>
              </a>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
