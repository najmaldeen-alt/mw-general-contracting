import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { PublicSiteConfig } from '../src/shared/contracting.ts';

interface PrivacyPageProps {
  config: PublicSiteConfig;
  onBackHome: () => void;
}

export function PrivacyPage({ config, onBackHome }: PrivacyPageProps) {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B172A] hover:text-[#B1862C]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى الرئيسية</span>
        </button>
      </div>

      <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-10">
        <header className="border-b border-slate-200 pb-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#B1862C]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span>حماية البيانات والخصوصية</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold text-[#0B172A] sm:text-3xl">
            سياسة الخصوصية وحماية البيانات الشخصية
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            تنطبق هذه السياسة على جميع الطلبات والبيانات المقدمة عبر موقع {config.companyName}.
          </p>
        </header>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-slate-700">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">1. الجهة المسؤولة عن البيانات</h2>
            <p>
              الجهة المسؤولة عن جمع ومعالجة البيانات عبر هذا الموقع هي{' '}
              <strong>{config.companyName}</strong> ({config.companyNameEn})
              {config.primaryCity ? ` — ${config.primaryCity}` : ''}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">2. البيانات التي يجمعها الموقع</h2>
            <p>عند تعبئة نموذج طلب عرض السعر، يجمع الموقع البيانات الضرورية فقط لتقييم طلبك والتواصل معك:</p>
            <ul className="list-disc space-y-1 pr-5 text-slate-700">
              <li>الاسم الكامل أو اسم الجهة.</li>
              <li>رقم الجوال للتواصل المباشر.</li>
              <li>نوع الخدمة المطلوبة والمدينة والحي / موقع المشروع.</li>
              <li>نوع المشروع وتفاصيل المشروع (عند إدخالها اختيارياً).</li>
              <li>الرقم المرجعي للطلب وتاريخ ووقت الإرسال.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">3. الغرض من جمع البيانات وطريقة استخدامها</h2>
            <p>
              تُستخدم البيانات حصرياً لدراسة طلب عرض السعر، التنسيق لمعاينة الموقع عند الحاجة، إعداد العرض الفني
              والمالي، والتواصل معك عبر الاتصال الهاتفي أو تطبيق واتساب بخصوص طلبك. لا تُستخدم البيانات لأغراض إعلانية
              أو تسويقية غير مرتبطة بطلبك.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">4. صلاحيات الوصول وحماية البيانات</h2>
            <p>
              تُحفظ طلبات العملاء في قاعدة بيانات محمية بصلاحيات وصول مقيدة، ولا يمكن لأي زائر آخر الاطلاع على بيانات
              طلبك. يقتصر الوصول إلى هذه السجلات على المشرف المعتمد وفريق العمل المختص بمتابعة الطلبات.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">5. الأطراف الخارجية ونقل البيانات</h2>
            <p>
              لا يتم بيع بيانات العملاء أو مشاركتها مع جهات إعلانية أو تحليلات خارجية. في حال تواصل العميل بنفسه عبر
              رابط واتساب المباشر، يخضع استخدام تطبيق واتساب لسياسة الخصوصية الخاصة بالخدمة.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">6. مدة الاحتفاظ بالبيانات</h2>
            <p>
              تُحفظ بيانات طلبات عروض الأسعار للمدة اللازمة لإتمام دراسة الطلب والتعاقد أو المتابعة الهندسية، وبما يتوافق
              مع المتطلبات النظامية المعمول بها في المملكة العربية السعودية لحماية البيانات الشخصية.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[#0B172A]">7. الاستفسارات وممارسة الحقوق</h2>
            <p>
              يحق لك الاستفسار عن بيانات طلبك أو طلب تحديثها أو حذفها بعد انتهاء الغرض النظامي منها عبر قنوات التواصل
              الرسمية المعتمدة للمؤسسة
              {config.officialEmail ? ` (${config.officialEmail})` : ''}
              {config.phone ? ` أو عبر الهاتف (${config.phone})` : ''}.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
