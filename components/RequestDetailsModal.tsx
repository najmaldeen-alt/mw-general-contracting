import { Loader2, MessageCircle, Phone, Save, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  REQUEST_STATUSES,
  STATUS_LABELS,
  type QuoteRequestRecord,
  type RequestActivityRecord,
  type RequestStatus,
} from '../src/shared/contracting.ts';
import { buildAdminWhatsAppUrl, buildTelUrl } from '../src/shared/validation.ts';

interface RequestDetailsModalProps {
  request: QuoteRequestRecord | null;
  activity: RequestActivityRecord[];
  loading: boolean;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (id: string, status: RequestStatus, adminNotes: string) => Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  request_created: 'إنشاء الطلب',
  status_updated: 'تحديث الحالة',
  notes_updated: 'تحديث الملاحظات الإدارية',
};

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function RequestDetailsModal({
  request,
  activity,
  loading,
  saving,
  error,
  onClose,
  onSave,
}: RequestDetailsModalProps) {
  const [status, setStatus] = useState<RequestStatus>('new');
  const [adminNotes, setAdminNotes] = useState('');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (request) {
      setStatus(request.status);
      setAdminNotes(request.admin_notes ?? '');
      setTimeout(() => closeBtnRef.current?.focus(), 30);
    }
  }, [request]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!request && !loading) {
    return null;
  }

  const waUrl = request ? buildAdminWhatsAppUrl(request.phone, request.request_number) : null;
  const telUrl = request ? buildTelUrl(request.phone) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-modal-title"
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="request-modal-title" className="text-lg font-bold text-[#0B172A]">
              تفاصيل الطلب{' '}
              {request && (
                <span className="font-mono-tabular text-[#B1862C]" dir="ltr">
                  {request.request_number}
                </span>
              )}
            </h2>
            {request && (
              <p className="mt-0.5 text-xs text-slate-500">
                تاريخ الإنشاء: {formatDateTime(request.created_at)}
              </p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التفاصيل"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-500">
            <Loader2 className="ml-2 h-5 w-5 animate-spin" aria-hidden="true" />
            <span>جاري تحميل تفاصيل الطلب...</span>
          </div>
        ) : request ? (
          <div className="space-y-8 p-6">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {/* Section 1: Customer Data (Strictly separated from admin notes) */}
            <section aria-labelledby="customer-data-heading">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <h3 id="customer-data-heading" className="text-sm font-bold text-[#0B172A]">
                  بيانات العميل والمشروع
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {telUrl && (
                    <a
                      href={telUrl}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#B1862C]" aria-hidden="true" />
                      <span>اتصال بالعميل</span>
                    </a>
                  )}
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>واتساب العميل</span>
                    </a>
                  )}
                </div>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">الاسم الكامل / الجهة</dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">{request.full_name}</dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">رقم الجوال</dt>
                  <dd className="font-mono-tabular mt-1 text-left text-sm font-semibold text-slate-900" dir="ltr">
                    {request.phone}
                  </dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">الخدمة المطلوبة</dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">{request.service}</dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">الموقع (المدينة / الحي)</dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {request.city} — {request.district}
                  </dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">نوع المشروع</dt>
                  <dd className="mt-1 text-sm text-slate-800">{request.project_type || 'غير محدد'}</dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <dt className="text-xs text-slate-500">المصدر</dt>
                  <dd className="mt-1 text-sm text-slate-800">{request.source}</dd>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
                  <dt className="text-xs text-slate-500">تفاصيل المشروع</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {request.details || 'لا توجد تفاصيل إضافية مرفقة.'}
                  </dd>
                </div>
              </dl>

              <p className="mt-2 text-xs text-slate-500">
                تنبيه: فتح واتساب يجهز الرسالة المبدئية فقط؛ يجب إرسالها يدوياً داخل تطبيق واتساب.
              </p>
            </section>

            {/* Section 2: Internal Admin Controls */}
            <section
              aria-labelledby="admin-controls-heading"
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
            >
              <h3 id="admin-controls-heading" className="text-sm font-bold text-[#0B172A]">
                الإدارة والملاحظات الداخلية (خاصة بالمشرف ولا تظهر للعميل)
              </h3>

              <div className="mt-4 grid grid-cols-1 gap-4">
                <div>
                  <label htmlFor="modal-status-select" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    حالة الطلب
                  </label>
                  <select
                    id="modal-status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as RequestStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                  >
                    {REQUEST_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="modal-admin-notes" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    ملاحظات المشرف الداخلية
                  </label>
                  <textarea
                    id="modal-admin-notes"
                    rows={3}
                    maxLength={4000}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="سجّل نتائج التواصل، موعد المعاينة، أو ملاحظات التسعير..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onSave(request.id, status, adminNotes)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0B172A] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#132540] disabled:opacity-65"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{saving ? 'جاري الحفظ...' : 'حفظ التحديثات'}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Section 3: Activity Log */}
            <section aria-labelledby="activity-log-heading">
              <h3 id="activity-log-heading" className="border-b border-slate-200 pb-2 text-sm font-bold text-[#0B172A]">
                سجل التعديلات والنشاط
              </h3>
              {activity.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">لا توجد تعديلات مسجلة بعد.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {activity.map((entry) => (
                    <li key={entry.id} className="py-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {ACTION_LABELS[entry.action_type] ?? entry.action_type}
                        </span>
                        <span className="font-mono-tabular text-slate-500">
                          {formatDateTime(entry.created_at)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-600">
                        <span>بواسطة: {entry.actor_email}</span>
                        {entry.previous_status && entry.new_status && entry.previous_status !== entry.new_status && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {STATUS_LABELS[entry.previous_status as RequestStatus] ?? entry.previous_status} ←{' '}
                              <strong className="text-[#0B172A]">
                                {STATUS_LABELS[entry.new_status as RequestStatus] ?? entry.new_status}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                      {entry.notes && (
                        <p className="mt-1.5 rounded bg-slate-50 px-2.5 py-1.5 text-slate-700">{entry.notes}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
