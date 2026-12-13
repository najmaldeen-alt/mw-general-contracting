import {
  Building2,
  ClipboardCheck,
  Hammer,
  HardHat,
  Layers,
  MapPin,
  MessageCircle,
  Paintbrush,
  Phone,
  ShieldCheck,
  Warehouse,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { SERVICE_DETAILS, type PublicSiteConfig, type ServiceType } from '../src/shared/contracting.ts';
import { buildClientWhatsAppUrl, buildTelUrl } from '../src/shared/validation.ts';
import { QuoteRequestForm } from './QuoteRequestForm.tsx';
import { ServiceQuoteModal } from './ServiceQuoteModal.tsx';
import { HeadOfficeMapView } from './HeadOfficeMapView.tsx';

interface PublicHomePageProps {
  config: PublicSiteConfig;
  onNavigatePrivacy: () => void;
}

const HERO_IMG = '/src/assets/images/hero_contracting_architecture_1797081324384.jpg';
const ABOUT_IMG = '/src/assets/images/about_engineering_site_1797081324235.jpg';
const FINISHING_IMG = '/src/assets/images/service_structural_finishing_1797081325594.jpg';
const MEP_IMG = '/src/assets/images/service_electromechanical_hvac_1797081324786.jpg';

const SERVICE_ICONS: Record<string, ReactNode> = {
  'general-contracting': <Building2 className="h-5 w-5" aria-hidden="true" />,
  'structural-concrete': <Layers className="h-5 w-5" aria-hidden="true" />,
  'finishing-works': <Paintbrush className="h-5 w-5" aria-hidden="true" />,
  'renovation-strengthening': <Hammer className="h-5 w-5" aria-hidden="true" />,
  'mep-hvac': <Zap className="h-5 w-5" aria-hidden="true" />,
  'infrastructure-networks': <Wrench className="h-5 w-5" aria-hidden="true" />,
  'steel-warehouses': <Warehouse className="h-5 w-5" aria-hidden="true" />,
  'project-management': <ClipboardCheck className="h-5 w-5" aria-hidden="true" />,
};

function ResilientImage({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B172A] to-[#1A3154] p-6 text-center text-slate-200 ${className ?? ''}`}
      >
        <HardHat className="mb-3 h-10 w-10 text-[#C89B3C]" aria-hidden="true" />
        <p className="text-sm font-semibold">{fallbackTitle}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function PublicHomePage({ config, onNavigatePrivacy }: PublicHomePageProps) {
  const [selectedService, setSelectedService] = useState<string>('');
  const [modalService, setModalService] = useState<ServiceType | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [siteContent, setSiteContent] = useState<{projects: Array<{id:string;title:string;location?:string;date?:string;description?:string;images?:string[]}>; advertisements: Array<{id:string;title:string;description?:string;image:string;startDate?:string;endDate?:string;active:boolean}>}>({projects:[],advertisements:[]});
  useEffect(() => { fetch('/api/public/content').then(r => r.ok ? r.json() : Promise.reject()).then(data => setSiteContent({projects:Array.isArray(data.projects)?data.projects:[],advertisements:Array.isArray(data.advertisements)?data.advertisements:[]})).catch(() => undefined); }, []);

  const whatsappUrl = buildClientWhatsAppUrl(config.whatsapp, {
    service: selectedService || undefined,
  });
  const telUrl = buildTelUrl(config.phone);

  const handleSelectServiceForQuote = (title: ServiceType) => {
    setSelectedService(title);
    setModalService(title);
  };

  return (
    <main>
      {/* 1. Hero Section */}
      <section id="hero" className="relative overflow-hidden bg-[#0B172A] text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold tracking-wide text-[#E2BC63]">
              <span>{config.companyName}</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap" dir="ltr">
                {config.companyNameEn}
              </span>
            </p>
            <h1
              className="mt-4 font-bold leading-tight text-white"
              style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)', textWrap: 'balance' }}
            >
              تنفيذ هندسي متكامل للمشاريع الإنشائية والمعمارية
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              ننفذ المشاريع السكنية والتجارية والصناعية وأعمال التشطيبات والبنية التحتية وفق المخططات الهندسية
              المعتمدة، مع متابعة مباشرة من تقديم طلب التسعير حتى التسليم النهائي.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#quote-form"
                className="inline-flex min-h-[46px] items-center justify-center rounded-lg bg-[#C89B3C] px-6 py-3 text-sm font-bold text-[#0B172A] transition-colors hover:bg-[#D6AC50] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                طلب عرض سعر
              </a>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-900/60 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-[#C89B3C] hover:text-[#E2BC63]"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>تواصل عبر واتساب</span>
                </a>
              )}

              {telUrl && (
                <a
                  href={telUrl}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  <Phone className="h-4 w-4 text-[#E2BC63]" aria-hidden="true" />
                  <span dir="ltr" className="font-mono-tabular">
                    {config.phone}
                  </span>
                </a>
              )}
            </div>

            {(config.primaryCity || config.serviceScope || config.licenseInfo) && (
              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-800 pt-5 text-xs text-slate-300">
                {config.primaryCity && (
                  <span>
                    المدينة الرئيسية: <strong className="text-white">{config.primaryCity}</strong>
                  </span>
                )}
                {config.primaryCity && config.serviceScope && <span aria-hidden="true">·</span>}
                {config.serviceScope && (
                  <span>
                    نطاق الخدمة: <strong className="text-white">{config.serviceScope}</strong>
                  </span>
                )}
                {(config.primaryCity || config.serviceScope) && config.licenseInfo && (
                  <span aria-hidden="true">·</span>
                )}
                {config.licenseInfo && (
                  <span>
                    الاعتماد: <strong className="text-white">{config.licenseInfo}</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 overflow-hidden rounded-xl border border-slate-800 sm:h-96 lg:h-full lg:min-h-[420px]">
              <ResilientImage
                src={config.heroImage || HERO_IMG}
                alt="مشروع مبنى تجاري وسكني حديث منفذ بمعايير المقاولات العامة"
                className="h-full w-full object-cover"
                fallbackTitle="مؤسسة إم دبليو للمقاولات العامة"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B172A]/60 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. About Section */}
      <section id="about" className="border-b border-slate-200 bg-white py-16 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="lg:col-span-5">
            <div className="h-72 overflow-hidden rounded-xl border border-slate-200 sm:h-80 lg:h-full">
              <ResilientImage
                src={config.aboutImage || ABOUT_IMG}
                alt="فريق المهندسين والمشرفين أثناء مراجعة المخططات في موقع العمل"
                className="h-full w-full object-cover"
                fallbackTitle="الإشراف الهندسي وإدارة المواقع"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm font-semibold text-[#B1862C]">من نحن</p>
            <h2 className="mt-2 text-2xl font-bold text-[#0B172A] sm:text-3xl">
              منهجية تنفيذ واضحة من دراسة المخططات حتى التسليم
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              تعمل {config.companyName} على تنفيذ مشاريع البناء والترميم والتشطيبات والأعمال الكهروميكانيكية
              والهياكل المعدنية، عبر فرق هندسية وإشرافية تلتزم بجودة المواد، دقة الجداول الزمنية، ووضوح البنود
              التعاقدية قبل بدء التنفيذ.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 sm:grid-cols-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B172A]">دراسة فنية مسبقة</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  مراجعة المخططات والمواصفات ومتطلبات الموقع قبل اعتماد عرض السعر.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0B172A]">ضبط الجودة والسلامة</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  إشراف هندسي ميداني ومتابعة مراحل التنفيذ والاختبارات الفنية أولاً بأول.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0B172A]">تواصل مباشر مع المؤسسة</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  استقبال تفاصيل المشروع مباشرة عبر واتساب والتنسيق بشأن المعاينة والتسعير.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Eight Core Services Section */}
      <section id="services" className="bg-slate-50 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#B1862C]">الخدمات المعتمدة</p>
            <h2 className="mt-2 text-2xl font-bold text-[#0B172A] sm:text-3xl">
              خدمات المقاولات والأعمال الهندسية
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              ثماني خدمات تخصصية تغطي دورة المشروع الكاملة. يمكنك اختيار أي خدمة لطلب عرض سعر مخصص لموقعك.
            </p>
          </div>

          {/* Editorial Media Highlights for Key Disciplines */}
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="h-56 overflow-hidden sm:h-64">
                <ResilientImage
                  src={FINISHING_IMG}
                  alt="أعمال التشطيبات الداخلية والواجهات المعمارية الفاخرة"
                  className="h-full w-full object-cover"
                  fallbackTitle="التشطيبات الداخلية والخارجية"
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">الأعمال المعمارية والتشطيب</p>
                <h3 className="mt-1 text-lg font-bold text-[#0B172A]">
                  تنفيذ التشطيبات والواجهات وفق أعلى معايير الحرفية
                </h3>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="h-56 overflow-hidden sm:h-64">
                <ResilientImage
                  src={MEP_IMG}
                  alt="أعمال الأنظمة الكهروميكانيكية والتكييف المركزي"
                  className="h-full w-full object-cover"
                  fallbackTitle="الأعمال الكهروميكانيكية والتكييف (MEP)"
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">الأنظمة الهندسية</p>
                <h3 className="mt-1 text-lg font-bold text-[#0B172A]">
                  تأسيس الأنظمة الكهروميكانيكية وشبكات التكييف والسلامة
                </h3>
              </div>
            </div>
          </div>

          {/* Complete 8-Service Catalog */}
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICE_DETAILS.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-[#C89B3C]"
              >
                <div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="font-mono-tabular text-sm font-semibold text-[#B1862C]">
                      {item.number}.
                    </span>
                    <span className="text-[#0B172A]">{SERVICE_ICONS[item.id]}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold leading-snug text-[#0B172A]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.summary}</p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">{item.scope}</p>
                  <button
                    type="button"
                    onClick={() => handleSelectServiceForQuote(item.title)}
                    className="mt-3 inline-flex items-center text-xs font-bold text-[#0B172A] underline decoration-[#C89B3C] underline-offset-4 hover:text-[#B1862C]"
                  >
                    طلب تسعير لهذه الخدمة
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {siteContent.advertisements.some(ad => ad.active && (!ad.startDate || ad.startDate <= new Date().toISOString().slice(0,10)) && (!ad.endDate || ad.endDate >= new Date().toISOString().slice(0,10))) && (
        <section aria-label="إعلانات المؤسسة" className="bg-[#0B172A] py-8 text-white">
          <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 lg:px-8 md:grid-cols-2">
            {siteContent.advertisements.filter(ad => ad.active && (!ad.startDate || ad.startDate <= new Date().toISOString().slice(0,10)) && (!ad.endDate || ad.endDate >= new Date().toISOString().slice(0,10))).map(ad => (
              <article key={ad.id} className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900/60 p-4 sm:flex-row">
                {ad.image && <img src={ad.image} alt={ad.title} loading="lazy" className="h-36 w-full rounded-lg object-cover sm:w-44"/>}
                <div><h2 className="text-lg font-bold text-[#E2BC63]">{ad.title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-200">{ad.description}</p></div>
              </article>
            ))}
          </div>
        </section>
      )}

      {siteContent.projects.length > 0 && (
        <section id="projects" className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p className="text-sm font-semibold text-[#B1862C]">نماذج من أعمالنا</p>
            <h2 className="mt-2 text-2xl font-bold text-[#0B172A] sm:text-3xl">آخر أعمالنا</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {siteContent.projects.map(project => (
                <article key={project.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {project.images?.[0] && <button type="button" onClick={() => setLightboxImage({ src: project.images![0], alt: project.title })} className="block w-full cursor-zoom-in" aria-label={`تكبير صورة ${project.title}`}><img src={project.images[0]} alt={project.title} loading="lazy" className="h-52 w-full object-cover"/></button>}
                  <div className="p-5"><h3 className="font-bold text-[#0B172A]">{project.title}</h3>
                    {(project.location || project.date) && <p className="mt-1 text-xs text-slate-500">{[project.location,project.date].filter(Boolean).join(' · ')}</p>}
                    {project.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{project.description}</p>}
                    {project.images && project.images.length > 1 && <div className="mt-3 grid grid-cols-3 gap-2">{project.images.slice(1).map((src,i)=><button type="button" key={src+i} onClick={() => setLightboxImage({ src, alt: project.title })} className="cursor-zoom-in"><img src={src} alt={project.title} loading="lazy" className="h-20 w-full rounded object-cover"/></button>)}</div>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Warranty & Commitment Section */}
      <section id="warranty" className="border-y border-slate-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 rounded-xl border border-slate-200 bg-[#0B172A] p-8 text-white lg:grid-cols-12 lg:items-center lg:p-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#E2BC63]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <span>الضمان وجودة التنفيذ</span>
              </div>
              <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                التزام تعاقدي موثق بضمان الأعمال المنفذة
              </h2>
              {config.warrantyPolicy ? (
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-200">
                  {config.warrantyPolicy}
                </p>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-slate-300">
                  تُحدد شروط الضمان ومدته ونطاق التغطية والاستثناءات بوضوح في العقد الرسمي المبرم لكل مشروع وفق طبيعة
                  الأعمال والمواصفات الفنية المعتمدة، مع تسليم شهادة الضمان عند الاستلام النهائي.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-800 pt-6 lg:col-span-4 lg:border-r lg:border-t-0 lg:pr-8 lg:pt-0">
              <p className="text-xs text-slate-400">بنود الاعتماد والتوثيق</p>
              <ul className="space-y-2.5 text-sm text-slate-200">
                <li>مواصفات مواد معتمدة قبل التوريد</li>
                <li>محاضر استلام مرحلية لكل بند</li>
                <li>وثيقة ضمان مرفقة بالعقد الرسمي</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <HeadOfficeMapView config={config} apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''} />

      {/* 5. Quote Request Form & Direct Contact Section */}
      <section id="quote-form" className="bg-slate-50 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-sm font-semibold text-[#B1862C]">طلب عرض سعر</p>
              <h2 className="mt-2 text-2xl font-bold text-[#0B172A] sm:text-3xl">
                أرسل تفاصيل مشروعك للمراجعة والتسعير
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                تُجهّز بيانات الطلب في رسالة واتساب لتُرسل مباشرة إلى المؤسسة. لا يحتفظ الموقع ببيانات العملاء أو ينشئ سجلاً لطلباتهم.
              </p>

              <div className="mt-8 space-y-4 rounded-xl border border-slate-200 bg-white p-6">
                <h3 className="text-base font-bold text-[#0B172A]">التواصل المباشر</h3>

                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>تواصل مباشر عبر واتساب</span>
                  </a>
                ) : (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    رابط واتساب المباشر سيُفعّل فور اعتماد رقم واتساب المؤسسة من لوحة المشرف.
                  </p>
                )}

                {telUrl ? (
                  <a
                    href={telUrl}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B172A] transition-colors hover:bg-slate-50"
                  >
                    <Phone className="h-4 w-4 text-[#B1862C]" aria-hidden="true" />
                    <span dir="ltr" className="font-mono-tabular">
                      {config.phone}
                    </span>
                  </a>
                ) : (
                  <p className="text-xs text-slate-500">
                    رقم الهاتف الرسمي يظهر هنا عند اعتماده في إعدادات المؤسسة.
                  </p>
                )}

                {config.primaryCity && (
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <MapPin className="h-4 w-4 shrink-0 text-[#B1862C]" aria-hidden="true" />
                    <span>
                      {config.primaryCity}
                      {config.serviceScope ? ` · ${config.serviceScope}` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8">
              <QuoteRequestForm
                config={config}
                selectedService={selectedService}
                onNavigatePrivacy={onNavigatePrivacy}
              />
            </div>
          </div>
        </div>
      </section>
      {modalService && <ServiceQuoteModal service={modalService} config={config} onClose={() => setModalService(null)} />}
      {lightboxImage && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="عرض الصورة المكبرة" onClick={() => setLightboxImage(null)}>
          <button type="button" onClick={() => setLightboxImage(null)} className="absolute right-4 top-4 rounded-full bg-white/15 px-4 py-2 text-sm font-bold text-white">إغلاق</button>
          <img src={lightboxImage.src} alt={lightboxImage.alt} className="max-h-[88vh] max-w-full rounded-lg object-contain" onClick={event => event.stopPropagation()} />
        </div>
      )}
    </main>
  );
}
