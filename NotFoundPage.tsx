import { ArrowRight } from 'lucide-react';

interface NotFoundPageProps {
  onBackHome: () => void;
}

export function NotFoundPage({ onBackHome }: NotFoundPageProps) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-mono-tabular text-sm font-semibold tracking-wider text-[#B1862C]">404</p>
      <h1 className="mt-3 text-3xl font-bold text-[#0B172A]">الصفحة غير موجودة</h1>
      <p className="mt-3 text-base leading-relaxed text-slate-600">
        تعذر العثور على الصفحة المطلوبة. قد يكون الرابط غير صحيح أو تم نقل الصفحة.
      </p>
      <button
        type="button"
        onClick={onBackHome}
        className="mt-8 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0B172A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#132540]"
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        <span>العودة إلى الصفحة الرئيسية</span>
      </button>
    </main>
  );
}
