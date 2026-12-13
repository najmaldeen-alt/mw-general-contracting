import {
  Download,
  Eye,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  TableProperties,
  Images,
  Mail,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  REQUEST_STATUSES,
  SERVICES,
  STATUS_LABELS,
  type PublicSiteConfig,
  type QuoteRequestRecord,
  type RequestActivityRecord,
  type RequestStatus,
} from '../src/shared/contracting.ts';
import { AdminSettingsPanel } from './AdminSettingsPanel.tsx';
import { AdminContentPanel } from './AdminContentPanel.tsx';
import { AdminInboxPanel } from './AdminInboxPanel.tsx';
import { RequestDetailsModal } from './RequestDetailsModal.tsx';

interface AdminDashboardProps {
  token: string;
  adminEmail: string;
  config: PublicSiteConfig;
  onConfigUpdated: (next: PublicSiteConfig) => void;
  onLogout: (notice?: string) => void;
  onBackHome: () => void;
}

const STATUS_TEXT_STYLE: Record<RequestStatus, string> = {
  new: 'text-blue-700 font-semibold',
  reviewed: 'text-slate-700 font-semibold',
  contacted: 'text-amber-700 font-semibold',
  inspection_pending: 'text-amber-800 font-semibold',
  quotation_sent: 'text-indigo-700 font-semibold',
  in_progress: 'text-[#B1862C] font-bold',
  completed: 'text-emerald-700 font-bold',
  cancelled: 'text-red-700 font-medium',
};

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function AdminDashboard({
  token,
  adminEmail,
  config,
  onConfigUpdated,
  onLogout,
  onBackHome,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'requests' | 'settings' | 'content' | 'inbox'>('content');

  // Query state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  // Data state
  const [items, setItems] = useState<QuoteRequestRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [kpis, setKpis] = useState({
    total: 0,
    newCount: 0,
    followUpCount: 0,
    inProgressCount: 0,
    completedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Modal state
  const [selectedRequest, setSelectedRequest] = useState<QuoteRequestRecord | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<RequestActivityRecord[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const buildQueryString = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (serviceFilter !== 'all') params.set('service', serviceFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      params.set('page', String(targetPage));
      params.set('pageSize', '10');
      return params.toString();
    },
    [search, statusFilter, serviceFilter, dateFrom, dateTo],
  );

  const fetchRequests = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/admin/requests?${buildQueryString(targetPage)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.');
          return;
        }
        const data = (await res.json()) as {
          items: QuoteRequestRecord[];
          total: number;
          page: number;
          totalPages: number;
          kpis: typeof kpis;
          error?: string;
        };
        if (!res.ok) {
          setLoadError(data.error ?? 'تعذر تحميل الطلبات.');
          return;
        }
        setItems(data.items);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
        setKpis(data.kpis);
      } catch {
        setLoadError('تعذر الاتصال بالخادم.');
      } finally {
        setLoading(false);
      }
    },
    [buildQueryString, onLogout, page, token],
  );

  useEffect(() => {
    if (activeTab === 'requests') fetchRequests(page);
  }, [activeTab, fetchRequests, page]);

  const handleOpenDetails = async (item: QuoteRequestRecord) => {
    setSelectedRequest(item);
    setSelectedActivity([]);
    setModalError(null);
    setModalLoading(true);
    try {
      const res = await fetch(`/api/admin/requests/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.');
        return;
      }
      const data = (await res.json()) as {
        request?: QuoteRequestRecord;
        activity?: RequestActivityRecord[];
        error?: string;
      };
      if (!res.ok || !data.request) {
        setModalError(data.error ?? 'تعذر تحميل تفاصيل الطلب.');
        return;
      }
      setSelectedRequest(data.request);
      setSelectedActivity(data.activity ?? []);
    } catch {
      setModalError('تعذر الاتصال بالخادم.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleSaveDetails = async (id: string, nextStatus: RequestStatus, nextNotes: string) => {
    setModalSaving(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/admin/requests/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus, adminNotes: nextNotes }),
      });
      if (res.status === 401) {
        onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.');
        return;
      }
      const data = (await res.json()) as {
        request?: QuoteRequestRecord;
        activity?: RequestActivityRecord[];
        error?: string;
      };
      if (!res.ok || !data.request) {
        setModalError(data.error ?? 'تعذر حفظ التعديلات.');
        return;
      }
      setSelectedRequest(data.request);
      setSelectedActivity(data.activity ?? []);
      fetchRequests(page);
    } catch {
      setModalError('تعذر الاتصال بالخادم.');
    } finally {
      setModalSaving(false);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await fetch(`/api/admin/export?${buildQueryString(1)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.');
        return;
      }
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mw-quote-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingCsv(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setServiceFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Admin Header */}
      <header className="border-b border-slate-200 bg-[#0B172A] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <span className="text-base font-bold text-white whitespace-nowrap">
              لوحة إدارة الموقع · MW
            </span>
            <nav aria-label="أقسام لوحة المشرف" className="flex items-center gap-1 rounded-lg bg-slate-900/80 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="hidden"
              >
                <TableProperties className="h-3.5 w-3.5" aria-hidden="true" />
                <span>الطلبات</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className={'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ' + (activeTab === 'inbox' ? 'bg-[#C89B3C] text-[#0B172A]' : 'text-slate-300 hover:text-white')}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>الرسائل الواردة</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('content')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${activeTab === 'content' ? 'bg-[#C89B3C] text-[#0B172A]' : 'text-slate-300 hover:text-white'}`}
              >
                <Images className="h-3.5 w-3.5" aria-hidden="true" />
                <span>المحتوى والصور</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'settings'
                    ? 'bg-[#C89B3C] text-[#0B172A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعدادات المؤسسة</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-300 sm:inline" dir="ltr">
              {adminEmail}
            </span>
            <button
              type="button"
              onClick={onBackHome}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap"
            >
              عرض الموقع
            </button>
            <button
              type="button"
              onClick={() => onLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-950/60 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'inbox' ? (
          <AdminInboxPanel token={token} />
        ) : activeTab === 'content' ? (
          <AdminContentPanel token={token} onUnauthorized={() => onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.')} />
        ) : activeTab === 'settings' ? (
          <AdminSettingsPanel
            token={token}
            config={config}
            onConfigUpdated={onConfigUpdated}
            onUnauthorized={() => onLogout('انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول.')}
          />
        ) : (
          <div className="space-y-6">
            {/* KPI Summary Grid */}
            <section aria-label="ملخص الطلبات" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              {[
                { label: 'إجمالي الطلبات', value: kpis.total, accent: 'text-[#0B172A]' },
                { label: 'الطلبات الجديدة', value: kpis.newCount, accent: 'text-blue-700' },
                { label: 'قيد المتابعة', value: kpis.followUpCount, accent: 'text-amber-700' },
                { label: 'قيد التنفيذ', value: kpis.inProgressCount, accent: 'text-[#B1862C]' },
                { label: 'الطلبات المكتملة', value: kpis.completedCount, accent: 'text-emerald-700' },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className={`tabular-nums mt-2 text-2xl font-bold ${kpi.accent}`}>{kpi.value}</p>
                </div>
              ))}
            </section>

            {/* Filters & Export Bar */}
            <section
              aria-label="تصفية الطلبات"
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                <div className="relative lg:col-span-4">
                  <label htmlFor="admin-search" className="sr-only">
                    بحث بالاسم أو رقم الجوال أو رقم الطلب
                  </label>
                  <Search
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="بحث بالاسم، الجوال، أو رقم الطلب..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B172A] focus:outline-2 focus:outline-[#C89B3C]"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label htmlFor="admin-status-filter" className="sr-only">
                    تصفية حسب الحالة
                  </label>
                  <select
                    id="admin-status-filter"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="all">كل الحالات</option>
                    {REQUEST_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="admin-service-filter" className="sr-only">
                    تصفية حسب الخدمة
                  </label>
                  <select
                    id="admin-service-filter"
                    value={serviceFilter}
                    onChange={(e) => {
                      setServiceFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="all">كل الخدمات</option>
                    {SERVICES.map((srv) => (
                      <option key={srv} value={srv}>
                        {srv}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 lg:col-span-3">
                  <label htmlFor="admin-date-from" className="text-xs text-slate-500 shrink-0">
                    من
                  </label>
                  <input
                    id="admin-date-from"
                    type="date"
                    dir="ltr"
                    aria-label="من تاريخ"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-800"
                  />
                  <label htmlFor="admin-date-to" className="text-xs text-slate-500 shrink-0">
                    إلى
                  </label>
                  <input
                    id="admin-date-to"
                    type="date"
                    dir="ltr"
                    aria-label="إلى تاريخ"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fetchRequests(page)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تحديث</span>
                  </button>
                  {(search || statusFilter !== 'all' || serviceFilter !== 'all' || dateFrom || dateTo) && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      إعادة ضبط التصفية
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B172A] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#132540] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 text-[#C89B3C]" aria-hidden="true" />
                  <span>{exportingCsv ? 'جاري التصدير...' : 'تصدير CSV'}</span>
                </button>
              </div>
            </section>

            {/* Requests Table */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {loadError && (
                <div role="alert" className="border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-800">
                  {loadError}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-right text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3.5">رقم الطلب</th>
                      <th className="px-4 py-3.5">اسم العميل</th>
                      <th className="px-4 py-3.5">الجوال</th>
                      <th className="px-4 py-3.5">الخدمة</th>
                      <th className="px-4 py-3.5">الموقع</th>
                      <th className="px-4 py-3.5">الحالة</th>
                      <th className="px-4 py-3.5">تاريخ الطلب</th>
                      <th className="px-4 py-3.5 text-left">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      Array.from({ length: 4 }).map((_, idx) => (
                        <tr key={idx}>
                          <td colSpan={8} className="px-4 py-4">
                            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                          </td>
                        </tr>
                      ))
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                          لا توجد طلبات مطابقة لمعايير البحث الحالية.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="font-mono-tabular px-4 py-3.5 font-semibold text-[#0B172A]" dir="ltr">
                            {item.request_number}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-900">{item.full_name}</td>
                          <td className="font-mono-tabular px-4 py-3.5 text-slate-700" dir="ltr">
                            {item.phone}
                          </td>
                          <td className="max-w-[210px] truncate px-4 py-3.5 text-slate-700" title={item.service}>
                            {item.service}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700">
                            {item.city} · {item.district}
                          </td>
                          <td className={`px-4 py-3.5 text-xs ${STATUS_TEXT_STYLE[item.status]}`}>
                            {STATUS_LABELS[item.status]}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-xs text-slate-500">
                            {formatDate(item.created_at)}
                          </td>
                          <td className="px-4 py-3.5 text-left">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item)}
                              aria-label={`عرض تفاصيل الطلب ${item.request_number}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B172A] hover:border-[#C89B3C] hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>عرض التفاصيل</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
                <span className="tabular-nums">
                  إجمالي النتائج المطابقة: <strong className="text-slate-900">{total}</strong>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(p - 1, 1))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                  >
                    السابق
                  </button>
                  <span className="tabular-nums px-2 font-medium text-slate-800">
                    صفحة {page} من {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                  >
                    التالي
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <RequestDetailsModal
        request={selectedRequest}
        activity={selectedActivity}
        loading={modalLoading}
        saving={modalSaving}
        error={modalError}
        onClose={() => setSelectedRequest(null)}
        onSave={handleSaveDetails}
      />
    </div>
  );
}
