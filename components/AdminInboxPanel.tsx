import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Mail, MailOpen, Trash2 } from 'lucide-react';

const SUPABASE_URL = 'https://gaxnwlokkuoregtabypo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_g-uRNHb2l-R30ZhBsWypjg_XjUHDSep';

type Message = {
  id: string;
  from_email: string | null;
  to_emails: string[];
  subject: string | null;
  text_body: string | null;
  html_body: string | null;
  received_at: string | null;
  created_at: string;
  is_read: boolean;
};

export function AdminInboxPanel({ token }: { token: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/inbound_email_messages?select=id,from_email,to_emails,subject,text_body,html_body,received_at,created_at,is_read&order=created_at.desc&limit=100`, { headers });
      if (!response.ok) throw new Error(`تعذر تحميل الرسائل (${response.status}).`);
      const data = await response.json() as Message[];
      setMessages(data);
      setSelected(current => current ? data.find(item => item.id === current.id) ?? null : null);
    } catch (e) { setError(e instanceof Error ? e.message : 'حدث خطأ أثناء تحميل الرسائل.'); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const markRead = async (message: Message) => {
    if (message.is_read) return;
    setBusy(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/inbound_email_messages?id=eq.${encodeURIComponent(message.id)}`, {
        method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ is_read: true }),
      });
      if (!response.ok) throw new Error('تعذر تحديث حالة الرسالة.');
      setMessages(items => items.map(item => item.id === message.id ? { ...item, is_read: true } : item));
      setSelected({ ...message, is_read: true });
    } catch (e) { setError(e instanceof Error ? e.message : 'تعذر تحديث الرسالة.'); }
    finally { setBusy(false); }
  };

  const remove = async (message: Message) => {
    if (!window.confirm('هل تريد حذف هذه الرسالة نهائيًا؟')) return;
    setBusy(true);
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/inbound_email_messages?id=eq.${encodeURIComponent(message.id)}`, {
        method: 'DELETE', headers,
      });
      if (!response.ok) throw new Error('تعذر حذف الرسالة.');
      setMessages(items => items.filter(item => item.id !== message.id));
      setSelected(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'تعذر حذف الرسالة.'); }
    finally { setBusy(false); }
  };

  return <section dir="rtl" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold text-[#0B172A]">الرسائل الواردة</h2><p className="mt-1 text-xs text-slate-600">رسائل البريد التي يستقبلها الموقع عبر Resend.</p></div>
      <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><RefreshCw size={15}/> تحديث</button>
    </div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <p className="py-8 text-center text-sm text-slate-500">جاري تحميل الرسائل...</p> :
      messages.length === 0 ? <div className="rounded-lg bg-slate-50 p-8 text-center text-sm text-slate-500"><Mail className="mx-auto mb-2" size={24}/>لا توجد رسائل واردة حتى الآن.</div> :
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="divide-y rounded-lg border">
          {messages.map(message => <button key={message.id} type="button" onClick={() => { setSelected(message); void markRead(message); }} className={`block w-full p-3 text-right hover:bg-slate-50 ${selected?.id === message.id ? 'bg-amber-50' : ''}`}>
            <div className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${message.is_read ? 'font-medium' : 'font-bold'}`}>{message.from_email || 'مرسل غير معروف'}</span><span className="shrink-0 text-[10px] text-slate-400">{new Date(message.received_at || message.created_at).toLocaleString('ar-SA')}</span></div>
            <p className="mt-1 truncate text-sm text-slate-700">{message.subject || '(بدون موضوع)'}</p>
            <p className="mt-1 truncate text-xs text-slate-400">{(message.text_body || '').slice(0, 100)}</p>
          </button>)}
        </div>
        <div className="min-h-56 rounded-lg border p-4">
          {selected ? <>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
              <div><h3 className="font-bold text-slate-900">{selected.subject || '(بدون موضوع)'}</h3><p className="mt-1 text-xs text-slate-500" dir="ltr">{selected.from_email}</p></div>
              <button type="button" disabled={busy} onClick={() => void remove(selected)} className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs text-red-700 disabled:opacity-50"><Trash2 size={13}/> حذف</button>
            </div>
            <p className="my-3 text-xs text-slate-500">إلى: {(selected.to_emails || []).join(', ')}</p>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-800">{selected.text_body || 'لا يوجد نص عادي في الرسالة.'}</pre>
            {selected.html_body && <p className="mt-4 text-xs text-slate-400">تحتوي الرسالة أيضًا على نسخة HTML لم يتم عرضها لأسباب أمنية.</p>}
          </> : <p className="py-16 text-center text-sm text-slate-400">اختر رسالة لعرض تفاصيلها.</p>}
        </div>
      </div>}
    <p className="text-xs text-slate-400">يعرض آخر 100 رسالة. المرفقات ونسخة HTML لم يتم تفعيل عرضهما بعد.</p>
  </section>;
}
