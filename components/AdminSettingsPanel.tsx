import { Loader2, Save, ImagePlus, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PublicSiteConfig } from '../src/shared/contracting.ts';

interface AdminSettingsPanelProps {
  token: string;
  config: PublicSiteConfig;
  onConfigUpdated: (next: PublicSiteConfig) => void;
  onUnauthorized: () => void;
}

export function AdminSettingsPanel({
  token,
  config,
  onConfigUpdated,
  onUnauthorized,
}: AdminSettingsPanelProps) {
  const [form, setForm] = useState<PublicSiteConfig>(config);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);


  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json()) as { config?: PublicSiteConfig; error?: string };
      if (!res.ok || !data.config) {
        setMessage({ type: 'err', text: data.error ?? 'تعذر حفظ الإعدادات.' });
        return;
      }
      onConfigUpdated(data.config);
      setForm(data.config);
      setMessage({ type: 'ok', text: 'تم حفظ بيانات المؤسسة المعتمدة وتحديث الموقع العام.' });
    } catch {
      setMessage({ type: 'err', text: 'تعذر الاتصال بالخادم.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCompanyImageUpload = async (field: 'heroImage' | 'aboutImage', file: File) => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'err', text: 'اختر صورة JPG أو PNG أو WEBP بحجم لا يتجاوز 5 ميجابايت.' });
      return;
    }
    setUploadingImage(field);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('تعذرت قراءة الصورة.'));
        reader.readAsDataURL(file);
      });
      const filename = field + '-' + Date.now();
      const response = await fetch('/api/admin/upload/company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ filename, mimeType: file.type, data }),
      });
      if (response.status === 401) { onUnauthorized(); return; }
      const result = await response.json() as { path?: string; error?: string };
      if (!response.ok || !result.path) throw new Error(result.error || 'تعذر رفع الصورة.');
      setForm((prev) => ({ ...prev, [field]: result.path }));
      setMessage({ type: 'ok', text: 'تم رفع الصورة. اضغط «حفظ إعدادات المؤسسة» لتفعيلها بالموقع.' });
    } catch (error) {
      setMessage({ type: 'err', text: error instanceof Error ? error.message : 'تعذر رفع الصورة.' });
    } finally {
      setUploadingImage(null);
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mw-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingBackup(false);
    }
  };


  return (
    <div className="space-y-8">
      {/* Institution Contact & Policy Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-bold text-[#0B172A]">اعتماد بيانات المؤسسة والتواصل</h2>
          <p className="mt-1 text-xs text-slate-600">
            لا يختلق النظام أرقاماً أو تراخيص أو مدد ضمان تلقائياً؛ تُعرض البيانات المدخلة هنا مباشرة في الموقع العام.
          </p>
        </div>

        {message && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-3 text-sm font-medium ${
              message.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="set-company-name" className="mb-1.5 block text-xs font-semibold text-slate-700">اسم المؤسسة بالعربية</label>
            <input id="set-company-name" value={form.companyName} onChange={e=>setForm(p=>({...p,companyName:e.target.value}))} className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"/>
          </div>
          <div>
            <label htmlFor="set-company-name-en" className="mb-1.5 block text-xs font-semibold text-slate-700">اسم المؤسسة بالإنجليزية</label>
            <input id="set-company-name-en" dir="ltr" value={form.companyNameEn} onChange={e=>setForm(p=>({...p,companyNameEn:e.target.value}))} className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-left text-sm"/>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-head-office" className="mb-1.5 block text-xs font-semibold text-slate-700">موقع المقر / العنوان</label>
            <input id="set-head-office" value={form.headOfficeAddress} onChange={e=>setForm(p=>({...p,headOfficeAddress:e.target.value}))} placeholder="العنوان الذي ترغب بعرضه للزوار" className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"/>
          </div>
          <div>
            <label htmlFor="set-phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
              رقم هاتف المؤسسة
            </label>
            <input
              id="set-phone"
              type="tel"
              dir="ltr"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+9665XXXXXXXX"
              className="font-mono-tabular w-full rounded-lg border border-slate-300 px-3.5 py-2 text-left text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-whatsapp" className="mb-1.5 block text-xs font-semibold text-slate-700">
              رقم واتساب المؤسسة (مع رمز الدولة)
            </label>
            <input
              id="set-whatsapp"
              type="tel"
              dir="ltr"
              value={form.whatsapp}
              onChange={(e) => setForm((p) => ({ ...p, whatsapp: e.target.value }))}
              placeholder="9665XXXXXXXX"
              className="font-mono-tabular w-full rounded-lg border border-slate-300 px-3.5 py-2 text-left text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
              البريد الرسمي (اختياري)
            </label>
            <input
              id="set-email"
              type="email"
              dir="ltr"
              value={form.officialEmail}
              onChange={(e) => setForm((p) => ({ ...p, officialEmail: e.target.value }))}
              placeholder="info@company.sa"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-left text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-city" className="mb-1.5 block text-xs font-semibold text-slate-700">
              المدينة الأساسية
            </label>
            <input
              id="set-city"
              type="text"
              value={form.primaryCity}
              onChange={(e) => setForm((p) => ({ ...p, primaryCity: e.target.value }))}
              placeholder="مثال: الرياض"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-scope" className="mb-1.5 block text-xs font-semibold text-slate-700">
              نطاق الخدمة الجغرافي
            </label>
            <input
              id="set-scope"
              type="text"
              value={form.serviceScope}
              onChange={(e) => setForm((p) => ({ ...p, serviceScope: e.target.value }))}
              placeholder="مثال: منطقة الرياض والمنطقة الشرقية"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="set-license" className="mb-1.5 block text-xs font-semibold text-slate-700">
              بيانات الترخيص / السجل التجاري
            </label>
            <input
              id="set-license"
              type="text"
              value={form.licenseInfo}
              onChange={(e) => setForm((p) => ({ ...p, licenseInfo: e.target.value }))}
              placeholder="يُضاف عند الاعتماد الرسمي"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">الصورة الرئيسية للموقع</p>
              {form.heroImage && <img src={form.heroImage} alt="معاينة الصورة الرئيسية" className="mb-2 h-32 w-full rounded object-cover"/>}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">
                <ImagePlus size={15}/>{uploadingImage==='heroImage'?'جاري الرفع...':'اختيار صورة رئيسية'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={Boolean(uploadingImage)} onChange={e=>{const file=e.target.files?.[0];if(file)void handleCompanyImageUpload('heroImage',file);e.target.value='';}}/>
              </label>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">صورة قسم من نحن</p>
              {form.aboutImage && <img src={form.aboutImage} alt="معاينة صورة من نحن" className="mb-2 h-32 w-full rounded object-cover"/>}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">
                <ImagePlus size={15}/>{uploadingImage==='aboutImage'?'جاري الرفع...':'اختيار صورة من نحن'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={Boolean(uploadingImage)} onChange={e=>{const file=e.target.files?.[0];if(file)void handleCompanyImageUpload('aboutImage',file);e.target.value='';}}/>
              </label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-warranty" className="mb-1.5 block text-xs font-semibold text-slate-700">
              نص سياسة الضمان المعتمدة (المدة والشروط والاستثناءات)
            </label>
            <textarea
              id="set-warranty"
              rows={4}
              value={form.warrantyPolicy}
              onChange={(e) => setForm((p) => ({ ...p, warrantyPolicy: e.target.value }))}
              placeholder="اكتب بنود الضمان المعتمدة رسمياً من صاحب المؤسسة..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B172A] px-5 py-2 text-sm font-bold text-white hover:bg-[#132540] disabled:opacity-65"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            <span>حفظ إعدادات المؤسسة</span>
          </button>
        </div>
      </form>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-700" aria-hidden="true"/>
          <div>
            <h3 className="text-base font-bold text-[#0B172A]">حماية حساب المشرف</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              بيانات دخول المشرف محفوظة في إعدادات Render السرية، وليست في قاعدة بيانات الموقع. لتغيير كلمة المرور، حدّث قيمة ADMIN_PASSCODE من إعدادات الخدمة في Render ثم أعد النشر.
            </p>
            <p className="mt-2 text-xs text-slate-500">لا تُدخل كلمة المرور أو مفاتيح GitHub في هذه الصفحة أو في ملفات المشروع.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
