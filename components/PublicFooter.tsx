import { MessageCircle, Phone } from 'lucide-react';
import type { PublicSiteConfig } from '../src/shared/contracting.ts';
import { buildClientWhatsAppUrl, buildTelUrl } from '../src/shared/validation.ts';

interface PublicFooterProps {
  config: PublicSiteConfig;
  onNavigate: (path: string) => void;
}

export function PublicFooter({ config, onNavigate }: PublicFooterProps) {
  const whatsappUrl = buildClientWhatsAppUrl(config.whatsapp);
  const telUrl = buildTelUrl(config.phone);

  const handleSectionLink = (hash: string) => {
    onNavigate('/');
    setTimeout(() => {
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <footer className="border-t border-slate-800 bg-[#0B172A] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="text-lg font-bold text-white">{config.companyName}</p>
            <p className="mt-1 text-xs font-medium text-[#E2BC63]">{config.companyNameEn}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              تنفيذ أعمال المقاولات العامة، البناء المتكامل، التشطيبات، الترميم، والأعمال الكهروميكانيكية وفق
              المعايير الهندسية المعتمدة.
            </p>
            {config.licenseInfo && (
              <p className="mt-3 text-xs text-slate-400">الاعتماد / الترخيص: {config.licenseInfo}</p>
            )}
          </div>

          <div className="md:col-span-4">
            <h2 className="text-sm font-bold text-white">روابط الموقع</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href="#hero"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLink('#hero');
                  }}
                  className="hover:text-[#E2BC63]"
                >
                  الرئيسية
                </a>
              </li>
              <li>
                <a
                  href="#about"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLink('#about');
                  }}
                  className="hover:text-[#E2BC63]"
                >
                  من نحن
                </a>
              </li>
              <li>
                <a
                  href="#services"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLink('#services');
                  }}
                  className="hover:text-[#E2BC63]"
                >
                  الخدمات
                </a>
              </li>
              <li>
                <a
                  href="#warranty"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLink('#warranty');
                  }}
                  className="hover:text-[#E2BC63]"
                >
                  الضمان
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="hover:text-[#E2BC63]"
                >
                  سياسة الخصوصية
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/admin');
                  }}
                  className="text-slate-400 hover:text-[#E2BC63]"
                >
                  بوابة المشرف
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-white">قنوات التواصل</h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 text-sm text-emerald-300 hover:text-emerald-200"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>واتساب المباشر</span>
                </a>
              )}
              {telUrl && (
                <a
                  href={telUrl}
                  className="inline-flex min-h-[40px] items-center gap-2 text-sm text-slate-200 hover:text-[#E2BC63]"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span dir="ltr" className="font-mono-tabular">
                    {config.phone}
                  </span>
                </a>
              )}
              {config.officialEmail && (
                <a
                  href={`mailto:${config.officialEmail}`}
                  className="text-sm text-slate-300 hover:text-[#E2BC63]"
                  dir="ltr"
                >
                  {config.officialEmail}
                </a>
              )}
              {!whatsappUrl && !telUrl && !config.officialEmail && (
                <p className="text-xs leading-relaxed text-slate-400">
                  تظهر بيانات الاتصال المعتمدة فور إضافتها من لوحة المشرف.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {config.companyName}. جميع الحقوق محفوظة.
          </p>
          <div className="text-left"><p>{config.primaryCity ? `المملكة العربية السعودية · ${config.primaryCity}` : 'المملكة العربية السعودية'}</p>{config.headOfficeAddress && <p className="mt-1 max-w-sm text-xs">المقر: {config.headOfficeAddress}</p>}</div>
        </div>
      </div>
    </footer>
  );
}
