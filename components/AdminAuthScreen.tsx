import { ArrowRight, Loader2, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { signInAdmin } from '../src/lib/supabase-public.ts';

interface AdminAuthScreenProps {
  initialNotice?: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onBackHome: () => void;
}

export function AdminAuthScreen({ initialNotice, onAuthenticated, onBackHome }: AdminAuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice ?? null);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const session = await signInAdmin(email.trim(), password);
      onAuthenticated(session.accessToken, session.email);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#0B172A] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <button type="button" onClick={onBackHome} className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-[#E2BC63]">
            <ArrowRight className="h-4 w-4" aria-hidden="true" /><span>العودة للموقع</span>
          </button>
          <span className="text-xs font-medium text-slate-400">MW General Contracting</span>
        </div>
        <div className="rounded-xl border border-slate-800 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0B172A] text-[#C89B3C]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B172A]">دخول لوحة المشرف</h1>
              <p className="text-xs text-slate-500">مؤسسة إم دبليو للمقاولات العامة</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
              الدخول محمي عبر Supabase Auth. يجب أن يكون البريد مضافاً مسبقاً إلى قائمة مشرفي الموقع.
            </p>
            {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">{error}</div>}
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold text-slate-800">البريد الإلكتروني للمشرف</label>
              <input id="admin-email" type="email" dir="ltr" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@company.sa" className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"/>
            </div>
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-semibold text-slate-800">كلمة المرور</label>
              <input id="admin-password" type="password" dir="ltr" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"/>
            </div>
            <button type="submit" disabled={submitting} className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B172A] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#132540] disabled:opacity-65">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/>}
              <span>{submitting ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
