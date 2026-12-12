import { useEffect, useState, type ChangeEvent } from 'react';
import { ImagePlus, Plus, Save, Trash2, Loader2 } from 'lucide-react';

type Project = {id:string;title:string;location:string;date:string;description:string;images:string[]};
type Ad = {id:string;title:string;description:string;image:string;startDate:string;endDate:string;active:boolean};
type Kind = 'projects'|'advertisements';

export function AdminContentPanel({token,onUnauthorized}:{token:string;onUnauthorized:()=>void}) {
  const [kind,setKind]=useState<Kind>('projects');
  const [projects,setProjects]=useState<Project[]>([]);
  const [ads,setAds]=useState<Ad[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const [uploading,setUploading]=useState<string|null>(null);

  const load=async()=>{
    setLoading(true);setMessage('');
    try {
      const r=await fetch('/api/public/content');
      const d=await r.json();
      if(!r.ok) throw new Error(d.error||'تعذر تحميل المحتوى');
      setProjects(Array.isArray(d.projects)?d.projects:[]);
      setAds(Array.isArray(d.advertisements)?d.advertisements:[]);
    } catch(e) {setMessage(e instanceof Error?e.message:'تعذر تحميل المحتوى');}
    finally {setLoading(false);}
  };
  useEffect(()=>{void load();},[]);
  const upload=async(file:File,folder:'projects'|'advertisements',id:string)=>{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setMessage('اختر JPG أو PNG أو WEBP بحجم لا يتجاوز 5 ميجابايت.');return;}
    setUploading(id);
    try {
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('تعذرت قراءة الصورة'));reader.readAsDataURL(file);});
      const filename=id.replace(/[^a-zA-Z0-9_-]/g,'-')+'-'+Date.now();
      const r=await fetch('/api/admin/upload/'+folder,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({filename,mimeType:file.type,data})});
      if(r.status===401){onUnauthorized();return;}
      const d=await r.json();if(!r.ok)throw new Error(d.error||'فشل رفع الصورة');
      if(folder==='projects') setProjects(p=>p.map(x=>x.id===id?{...x,images:[...x.images,d.path]}:x));
      else setAds(p=>p.map(x=>x.id===id?{...x,image:d.path}:x));
      setMessage('تم رفع الصورة إلى GitHub. احفظ القسم لتثبيت ربطها بالمحتوى.');
    } catch(e){setMessage(e instanceof Error?e.message:'فشل رفع الصورة');}
    finally{setUploading(null);}
  };
  const save=async()=>{
    setSaving(true);setMessage('');
    try{
      const payload=kind==='projects'?{projects}:{advertisements:ads};
      const r=await fetch('/api/admin/content/'+kind,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload)});
      if(r.status===401){onUnauthorized();return;}
      const d=await r.json();if(!r.ok)throw new Error(d.error||'تعذر الحفظ');
      setMessage('تم حفظ '+(kind==='projects'?'الأعمال':'الإعلانات')+' في GitHub.');
    }catch(e){setMessage(e instanceof Error?e.message:'تعذر الحفظ');}
    finally{setSaving(false);}
  };
  const add=()=>{
    const id='item-'+Date.now();
    if(kind==='projects')setProjects(p=>[{id,title:'عمل جديد',location:'',date:'',description:'',images:[]},...p]);
    else setAds(p=>[{id,title:'إعلان جديد',description:'',image:'',startDate:'',endDate:'',active:true},...p]);
  };
  const updateProject=(id:string,patch:Partial<Project>)=>setProjects(p=>p.map(x=>x.id===id?{...x,...patch}:x));
  const updateAd=(id:string,patch:Partial<Ad>)=>setAds(p=>p.map(x=>x.id===id?{...x,...patch}:x));
  return <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold text-[#0B172A]">محتوى الموقع والصور</h2><p className="mt-1 text-xs text-slate-600">تُحفظ البيانات والصور في ملفات GitHub الخاصة بالمشروع.</p></div>
      <div className="flex gap-2">
        <button type="button" onClick={()=>setKind('projects')} className={`rounded-lg px-4 py-2 text-sm font-bold ${kind==='projects'?'bg-[#0B172A] text-white':'border border-slate-300'}`}>آخر أعمالنا</button>
        <button type="button" onClick={()=>setKind('advertisements')} className={`rounded-lg px-4 py-2 text-sm font-bold ${kind==='advertisements'?'bg-[#0B172A] text-white':'border border-slate-300'}`}>الإعلانات</button>
      </div>
    </div>
    {message&&<p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{message}</p>}
    {loading?<p className="py-8 text-center text-sm text-slate-500">جاري تحميل المحتوى...</p>:<>
      <div className="flex justify-between gap-3"><span className="text-sm text-slate-500">عدد العناصر: {kind==='projects'?projects.length:ads.length}</span><button type="button" onClick={add} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"><Plus size={16}/> إضافة عنصر</button></div>
      {kind==='projects'?projects.map((p)=><article key={p.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div className="flex justify-between"><strong className="text-sm">بيانات العمل</strong><button type="button" onClick={()=>setProjects(xs=>xs.filter(x=>x.id!==p.id))} aria-label="حذف العمل"><Trash2 size={17}/></button></div>
        <input aria-label="عنوان العمل" value={p.title} onChange={e=>updateProject(p.id,{title:e.target.value})} placeholder="عنوان العمل" className="w-full rounded border p-2 text-sm"/>
        <div className="grid gap-2 sm:grid-cols-2"><input aria-label="الموقع" value={p.location} onChange={e=>updateProject(p.id,{location:e.target.value})} placeholder="الموقع" className="rounded border p-2 text-sm"/><input aria-label="التاريخ" type="date" value={p.date} onChange={e=>updateProject(p.id,{date:e.target.value})} className="rounded border p-2 text-sm"/></div>
        <textarea aria-label="الوصف" value={p.description} onChange={e=>updateProject(p.id,{description:e.target.value})} placeholder="وصف العمل" className="w-full rounded border p-2 text-sm"/>
        <div className="flex flex-wrap items-center gap-3">{p.images.map(src=><div key={src} className="relative"><img src={src} alt="" className="h-20 w-24 rounded object-cover"/><button type="button" onClick={()=>updateProject(p.id,{images:p.images.filter(x=>x!==src)})} className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow" aria-label="إزالة الصورة"><Trash2 size={14}/></button></div>)}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm"><ImagePlus size={16}/>{uploading===p.id?'يرفع...':'رفع صورة'}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e:ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];if(f)void upload(f,'projects',p.id);e.target.value='';}}/></label></div>
      </article>):ads.map(a=><article key={a.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div className="flex justify-between"><strong className="text-sm">بيانات الإعلان</strong><button type="button" onClick={()=>setAds(xs=>xs.filter(x=>x.id!==a.id))} aria-label="حذف الإعلان"><Trash2 size={17}/></button></div>
        <input aria-label="عنوان الإعلان" value={a.title} onChange={e=>updateAd(a.id,{title:e.target.value})} placeholder="عنوان الإعلان" className="w-full rounded border p-2 text-sm"/>
        <textarea aria-label="وصف الإعلان" value={a.description} onChange={e=>updateAd(a.id,{description:e.target.value})} placeholder="وصف الإعلان" className="w-full rounded border p-2 text-sm"/>
        <div className="grid gap-2 sm:grid-cols-2"><input aria-label="بداية الإعلان" type="date" value={a.startDate} onChange={e=>updateAd(a.id,{startDate:e.target.value})} className="rounded border p-2 text-sm"/><input aria-label="نهاية الإعلان" type="date" value={a.endDate} onChange={e=>updateAd(a.id,{endDate:e.target.value})} className="rounded border p-2 text-sm"/></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={a.active} onChange={e=>updateAd(a.id,{active:e.target.checked})}/> إعلان نشط</label>
        <div className="flex items-center gap-3">{a.image&&<img src={a.image} alt="" className="h-20 w-28 rounded object-cover"/>}<label className="inline-flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm"><ImagePlus size={16}/>{uploading===a.id?'يرفع...':'رفع صورة الإعلان'}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e:ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];if(f)void upload(f,'advertisements',a.id);e.target.value='';}}/></label></div>
      </article>)}
      <div className="flex justify-end border-t pt-4"><button type="button" disabled={saving||Boolean(uploading)} onClick={()=>void save()} className="inline-flex items-center gap-2 rounded-lg bg-[#0B172A] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving?<Loader2 size={16} className="animate-spin"/>:<Save size={16}/>} حفظ هذا القسم</button></div>
    </>}
  </section>;
}
