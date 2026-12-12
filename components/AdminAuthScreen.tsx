import { ArrowRight, KeyRound, Loader2, Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

interface AdminAuthScreenProps {
  initialNotice?: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onBackHome: () => void;
}

export function AdminAuthScreen({
  initialNotice,
  onAuthenticated,
  onBackHome,
}: AdminAuthScreenProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice ?? null);

  const [showForgot, setShowForgot] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth-status')
      .then((res) => res.json())
      .then((data: { setupRequired?: boolean }) => {
        if (active) {
          setSetupRequired(Boolean(data.setupRequired));
        }
      })
      .catch(() => {
        if (active) setError('تعذر الاتصال بالخادم للتحقق من حالة الدخول.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, setupToken }),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { email: string };
        error?: string;
      };

      if (!res.ok || !data.token || !data.admin) {
        setError(data.error ?? 'بيانات الدخول غير صحيحة.');
        return;
      }
      onAuthenticated(data.token, data.admin.email);
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (password.length < 8) {
      setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { email: string };
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setError(data.error ?? 'تعذر إعداد حساب المشرف.');
        return;
      }
      onAuthenticated(data.token, data.admin.email);
    } catch {
      setError('تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async () => {
    setForgotLoading(true);
    setForgotMessage(null);
    try {
      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string };
      setForgotMessage(
        data.message ?? 'يرجى التواصل مع مالك النظام لإعادة تعيين صلاحية الدخول.',
      );
    } catch {
      setForgotMessage('تعذر إرسال الطلب حالياً.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#0B172A] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-[#E2BC63]"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>العودة للموقع</span>
          </button>
          <span className="text-xs font-medium text-slate-400">MW General Contracting</span>
        </div>

        <div className="rounded-xl border border-slate-800 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0B172A] text-[#C89B3C]">
              {setupRequired ? (
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B172A]">
                {setupRequired ? 'إعداد حساب المشرف الأول' : 'دخول لوحة المشرف'}
              </h1>
              <p className="text-xs text-slate-500">مؤسسة إم دبليو للمقاولات العامة</p>
            </div>
          </div>

          {loadingStatus ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="ml-2 h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جاري التحقق من حالة النظام...</span>
            </div>
          ) : (
            <form onSubmit={setupRequired ? handleSetup : handleLogin} className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              {setupRequired && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                  لم يتم تعيين حساب مشرف بعد. أنشئ بريد المشرف وكلمة المرور الآن لقفل الحساب وتأمين لوحة الإدارة.
                </p>
              )}

              {setupRequired && (
                <div>
                  <label htmlFor="admin-setup-token" className="mb-1.5 block text-sm font-semibold text-slate-800">
                    رمز تهيئة المشرف
                  </label>
                  <input
                    id="admin-setup-token"
                    type="password"
                    dir="ltr"
                    required
                    autoComplete="off"
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    placeholder="أدخل ADMIN_SETUP_TOKEN"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                  />
                  <p className="mt-1 text-xs text-slate-500">يُنشئ مالك الموقع هذا الرمز في إعدادات الاستضافة، ولا يُعرض للزوار.</p>
                </div>
              )}

              <div>
                <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  البريد الإلكتروني للمشرف
                </label>
                <input
                  id="admin-email"
                  type="email"
                  dir="ltr"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.sa"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  كلمة المرور
                </label>
                <input
                  id="admin-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={setupRequired ? 8 : 1}
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                />
              </div>

              {setupRequired && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="mb-1.5 block text-sm font-semibold text-slate-800"
                  >
                    تأكيد كلمة المرور
                  </label>
                  <input
                    id="admin-password-confirm"
                    type="password"
                    dir="ltr"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-left text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B172A] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#132540] disabled:opacity-65"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {submitting
                    ? 'جاري التحقق...'
                    : setupRequired
                      ? 'اعتماد حساب المشرف والدخول'
                      : 'تسجيل الدخول'}
                </span>
              </button>

              {!setupRequired && (
                <div className="border-t border-slate-100 pt-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot((v) => !v);
                      setForgotMessage(null);
                    }}
                    className="text-xs font-semibold text-slate-600 underline underline-offset-4 hover:text-[#0B172A]"
                  >
                    نسيت كلمة المرور / استعادة الوصول؟
                  </button>

                  {showForgot && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-right text-xs text-slate-700">
                      <p className="leading-relaxed">
                        حسابات الإدارة محمية ولا تسمح بإعادة التعيين المفتوحة. يمكنك طلب إرشادات الاستعادة:
                      </p>
                      <button
                        type="button"
                        disabled={forgotLoading}
                        onClick={handleForgotSubmit}
                        className="mt-2 inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        {forgotLoading ? 'جاري الطلب...' : 'عرض إرشادات الاستعادة'}
                      </button>
                      {forgotMessage && (
                        <p className="mt-2 leading-relaxed text-[#0B172A]">{forgotMessage}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
