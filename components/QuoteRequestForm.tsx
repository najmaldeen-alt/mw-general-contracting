import { CheckCircle2, Loader2, MessageCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PROJECT_TYPES, SERVICES, type PublicSiteConfig } from '../src/shared/contracting.ts';
import {
  buildClientWhatsAppUrl,
  validateQuotePayload,
  type ValidationErrors,
} from '../src/shared/validation.ts';

interface QuoteRequestFormProps {
  config: PublicSiteConfig;
  selectedService?: string;
  onNavigatePrivacy: () => void;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function QuoteRequestForm({
  config,
  selectedService,
  onNavigatePrivacy,
}: QuoteRequestFormProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [projectType, setProjectType] = useState('');
  const [details, setDetails] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRequestNumber, setSubmittedRequestNumber] = useState<string | null>(null);
  const [submittedSnapshot, setSubmittedSnapshot] = useState<{
    service: string;
    city: string;
    district: string;
  } | null>(null);

  useEffect(() => {
    if (selectedService && (SERVICES as readonly string[]).includes(selectedService)) {
      setService(selectedService);
      setFieldErrors((prev) => ({ ...prev, service: undefined }));
    }
  }, [selectedService]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitError(null);
    const check = validateQuotePayload({
      fullName,
      phone,
      service,
      city,
      district,
      projectType: projectType || undefined,
      details: details || undefined,
      privacyAccepted,
      honeypot,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      setSubmitError('يرجى مراجعة الحقول الموضحة أدناه وإكمال البيانات المطلوبة.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/submit-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          fullName: check.sanitized.fullName,
          phone: check.sanitized.phone,
          service: check.sanitized.service,
          city: check.sanitized.city,
          district: check.sanitized.district,
          projectType: check.sanitized.projectType,
          details: check.sanitized.details,
          privacyAccepted: true,
          honeypot,
          idempotencyKey,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        requestNumber?: string;
        error?: string;
        fieldErrors?: ValidationErrors;
      };

      if (!response.ok || !data.ok || !data.requestNumber) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        setSubmitError(data.error ?? 'تعذر حفظ الطلب في الوقت الحالي. يرجى المحاولة مرة أخرى.');
        return;
      }

      setSubmittedSnapshot({
        service: check.sanitized.service,
        city: check.sanitized.city,
        district: check.sanitized.district,
      });
      setSubmittedRequestNumber(data.requestNumber);
    } catch {
      setSubmitError('تعذر الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForNewRequest = () => {
    setFullName('');
    setPhone('');
    setService('');
    setCity('');
    setDistrict('');
    setProjectType('');
    setDetails('');
    setPrivacyAccepted(false);
    setFieldErrors({});
    setSubmitError(null);
    setSubmittedRequestNumber(null);
    setSubmittedSnapshot(null);
    setIdempotencyKey(createIdempotencyKey());
  };

  if (submittedRequestNumber) {
    const waUrl = buildClientWhatsAppUrl(config.whatsapp, submittedSnapshot ?? undefined);

    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-emerald-200 bg-white p-6 sm:p-8"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-3">
            <h3 className="text-xl font-bold text-[#0B172A]">تم استلام طلبك بنجاح.</h3>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-sm text-slate-600">رقم الطلب: </span>
              <span className="font-mono-tabular text-base font-bold text-[#0B172A]" dir="ltr">
                {submittedRequestNumber}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700">
              شكراً لثقتك بمؤسسة إم دبليو للمقاولات العامة.
              <br />
              سيتم التواصل معك لمتابعة طلبك.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>متابعة الطلب عبر واتساب</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleResetForNewRequest}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            إرسال طلب جديد
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
    >
      <div aria-live="polite" className="mb-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {submitError}
          </div>
        )}
      </div>

      {/* Honeypot anti-spam trap (hidden from users) */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="quote-website-url">Website</label>
        <input
          id="quote-website-url"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* Full Name */}
        <div className="sm:col-span-2">
          <label htmlFor="quote-full-name" className="mb-1.5 block text-sm font-semibold text-slate-800">
            الاسم الكامل / الجهة <span className="text-red-600">*</span>
          </label>
          <input
            id="quote-full-name"
            name="fullName"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'error-full-name' : undefined}
            placeholder="مثال: شركة البناء المتقدمة أو الاسم الثلاثي"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          />
          {fieldErrors.fullName && (
            <p id="error-full-name" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        {/* Phone */}
        <div>
          <label htmlFor="quote-phone" className="mb-1.5 block text-sm font-semibold text-slate-800">
            رقم الجوال <span className="text-red-600">*</span>
          </label>
          <input
            id="quote-phone"
            name="phone"
            type="tel"
            dir="ltr"
            inputMode="tel"
            required
            maxLength={24}
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? 'error-phone' : 'hint-phone'}
            placeholder="05XXXXXXXX / +9665XXXXXXXX"
            className="font-mono-tabular w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-left text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          />
          {fieldErrors.phone ? (
            <p id="error-phone" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.phone}
            </p>
          ) : (
            <p id="hint-phone" className="mt-1.5 text-xs text-slate-500">
              يقبل الصيغة السعودية أو الدولية مع رمز الدولة.
            </p>
          )}
        </div>

        {/* Service */}
        <div>
          <label htmlFor="quote-service" className="mb-1.5 block text-sm font-semibold text-slate-800">
            الخدمة المطلوبة <span className="text-red-600">*</span>
          </label>
          <select
            id="quote-service"
            name="service"
            required
            value={service}
            onChange={(e) => {
              setService(e.target.value);
              if (fieldErrors.service) setFieldErrors((p) => ({ ...p, service: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.service)}
            aria-describedby={fieldErrors.service ? 'error-service' : undefined}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          >
            <option value="">اختر الخدمة</option>
            {SERVICES.map((srv) => (
              <option key={srv} value={srv}>
                {srv}
              </option>
            ))}
          </select>
          {fieldErrors.service && (
            <p id="error-service" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.service}
            </p>
          )}
        </div>

        {/* City */}
        <div>
          <label htmlFor="quote-city" className="mb-1.5 block text-sm font-semibold text-slate-800">
            المدينة <span className="text-red-600">*</span>
          </label>
          <input
            id="quote-city"
            name="city"
            type="text"
            required
            maxLength={80}
            autoComplete="address-level2"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.city)}
            aria-describedby={fieldErrors.city ? 'error-city' : undefined}
            placeholder="مثال: الرياض"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          />
          {fieldErrors.city && (
            <p id="error-city" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.city}
            </p>
          )}
        </div>

        {/* District */}
        <div>
          <label htmlFor="quote-district" className="mb-1.5 block text-sm font-semibold text-slate-800">
            الحي / موقع المشروع <span className="text-red-600">*</span>
          </label>
          <input
            id="quote-district"
            name="district"
            type="text"
            required
            maxLength={100}
            autoComplete="address-level3"
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value);
              if (fieldErrors.district) setFieldErrors((p) => ({ ...p, district: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.district)}
            aria-describedby={fieldErrors.district ? 'error-district' : undefined}
            placeholder="مثال: حي الملقا"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          />
          {fieldErrors.district && (
            <p id="error-district" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.district}
            </p>
          )}
        </div>

        {/* Project Type (Optional) */}
        <div className="sm:col-span-2">
          <label htmlFor="quote-project-type" className="mb-1.5 block text-sm font-semibold text-slate-800">
            نوع المشروع <span className="text-xs font-normal text-slate-500">(اختياري)</span>
          </label>
          <select
            id="quote-project-type"
            name="projectType"
            value={projectType}
            onChange={(e) => setProjectType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          >
            <option value="">اختر نوع المشروع (اختياري)</option>
            {PROJECT_TYPES.map((pt) => (
              <option key={pt} value={pt}>
                {pt}
              </option>
            ))}
          </select>
        </div>

        {/* Project Details (Optional) */}
        <div className="sm:col-span-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="quote-details" className="block text-sm font-semibold text-slate-800">
              تفاصيل المشروع <span className="text-xs font-normal text-slate-500">(اختياري)</span>
            </label>
            <span className="tabular-nums text-xs text-slate-500">{details.length} / 3000</span>
          </div>
          <textarea
            id="quote-details"
            name="details"
            rows={4}
            maxLength={3000}
            value={details}
            onChange={(e) => {
              setDetails(e.target.value);
              if (fieldErrors.details) setFieldErrors((p) => ({ ...p, details: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.details)}
            aria-describedby={fieldErrors.details ? 'error-details' : undefined}
            placeholder="المساحة التقريبية، المرحلة الحالية، أو أي ملاحظات فنية تود إضافتها..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-offset-0 focus:outline-[#C89B3C]"
          />
          {fieldErrors.details && (
            <p id="error-details" className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.details}
            </p>
          )}
        </div>

        {/* Privacy Consent */}
        <div className="sm:col-span-2">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              id="quote-privacy"
              type="checkbox"
              checked={privacyAccepted}
              onChange={(e) => {
                setPrivacyAccepted(e.target.checked);
                if (fieldErrors.privacyAccepted) {
                  setFieldErrors((p) => ({ ...p, privacyAccepted: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.privacyAccepted)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0B172A] focus:ring-[#C89B3C]"
            />
            <span className="text-sm leading-relaxed text-slate-700">
              أوافق على{' '}
              <button
                type="button"
                onClick={onNavigatePrivacy}
                className="font-semibold text-[#0B172A] underline decoration-[#C89B3C] underline-offset-4 hover:text-[#B1862C]"
              >
                سياسة الخصوصية
              </button>{' '}
              واستخدام بياناتي للتواصل بشأن طلب عرض السعر. <span className="text-red-600">*</span>
            </span>
          </label>
          {fieldErrors.privacyAccepted && (
            <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.privacyAccepted}</p>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#0B172A] px-7 py-3 text-sm font-bold text-white transition-colors hover:bg-[#132540] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89B3C]"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب عرض السعر'}</span>
        </button>

        <p className="text-xs text-slate-500">سيتم تزويدك برقم مرجعي فوري بعد حفظ الطلب.</p>
      </div>
    </form>
  );
}
