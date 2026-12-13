import { useMemo, useState } from 'react';
import { X, MessageCircle, Phone } from 'lucide-react';
import { SERVICE_FORM_FIELDS, type PublicSiteConfig, type ServiceType } from '../src/shared/contracting.ts';
import { buildClientWhatsAppUrl, buildTelUrl } from '../src/shared/validation.ts';

export function ServiceQuoteModal({ service, config, onClose }: { service: ServiceType | null; config: PublicSiteConfig; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(config.primaryCity || '');
  const [district, setDistrict] = useState('');
  const [notes, setNotes] = useState('');
  const fields = service ? SERVICE_FORM_FIELDS[service] : [];
  const details = useMemo(() => [...fields.map(field => values[field.label]?.trim() ? `${field.label}: ${values[field.label].trim()}` : ''), notes.trim() ? `ملاحظات: ${notes.trim()}` : ''].filter(Boolean).join('\n'), [fields, values, notes]);
  const whatsappUrl = service ? buildClientWhatsAppUrl(config.whatsapp, { fullName: name, phone, service, city, district, details }) : null;
  const telUrl = buildTelUrl(config.phone);
  if (!service) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#07111f]/75 p-3 sm:p-6" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="service-quote-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4"><div><p className="text-xs font-semibold text-[#946B18]">طلب تسعير مخصص</p><h2 id="service-quote-title" className="mt-1 text-xl font-bold text-[#0B172A]">{service}</h2><p className="mt-2 text-xs text-slate-500">جميع الخانات اختيارية. أضف ما يتوفر لديك فقط.</p></div><button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map(field => <label key={field.label} className="text-sm font-semibold text-slate-700">{field.label}<input value={values[field.label] || ''} onChange={e => setValues(p => ({ ...p, [field.label]: e.target.value }))} placeholder={field.placeholder} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>)}
          <label className="text-sm font-semibold text-slate-700">الاسم (اختياري)<input value={name} onChange={e => setName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
          <label className="text-sm font-semibold text-slate-700">رقم التواصل (اختياري)<input dir="ltr" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-left text-sm font-normal" /></label>
          <label className="text-sm font-semibold text-slate-700">المدينة (اختياري)<input value={city} onChange={e => setCity(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
          <label className="text-sm font-semibold text-slate-700">الحي / الموقع (اختياري)<input value={district} onChange={e => setDistrict(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
          <label className="sm:col-span-2 text-sm font-semibold text-slate-700">ملاحظات إضافية (اختياري)<textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal" /></label>
        </div>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          {whatsappUrl ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" onClick={onClose} className="mw-btn-brass inline-flex min-h-11 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold"><MessageCircle className="h-4 w-4" />إرسال الطلب عبر واتساب</a> : <p className="w-full rounded-lg bg-amber-50 p-3 text-sm text-amber-900">رقم واتساب المؤسسة غير مضبوط في الإعدادات.</p>}
          {telUrl && <a href={telUrl} className="mw-btn-navy inline-flex min-h-11 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold"><Phone className="h-4 w-4" />الاتصال بالمؤسسة</a>}
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700">إغلاق</button>
        </div>
      </section>
    </div>
  );
}
