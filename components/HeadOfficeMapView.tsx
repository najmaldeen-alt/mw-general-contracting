import { useEffect, useRef, useState } from 'react';
import type { PublicSiteConfig } from '../src/shared/contracting.ts';
import { loadGoogleMaps } from '../src/shared/google-maps.ts';

export function HeadOfficeMapView({ config, apiKey }: { config: PublicSiteConfig; apiKey: string }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [mapError, setMapError] = useState(false);
  const lat = config.headOfficeLat;
  const lng = config.headOfficeLng;

  useEffect(() => {
    if (!apiKey || typeof lat !== 'number' || typeof lng !== 'number' || !mapElement.current) return;
    let disposed = false;
    loadGoogleMaps(apiKey).then((maps) => {
      if (disposed || !mapElement.current) return;
      const position = { lat, lng };
      const map = new maps.Map(mapElement.current, { center: position, zoom: 15, mapTypeControl: false, streetViewControl: false });
      new maps.Marker({ map, position, title: config.companyName });
    }).catch(() => setMapError(true));
    return () => { disposed = true; };
  }, [apiKey, lat, lng, config.companyName]);

  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  return <section aria-labelledby="head-office-title" className="border-y border-slate-200 bg-white py-14">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-[#946B18]">موقع المؤسسة</p><h2 id="head-office-title" className="mt-1 text-2xl font-bold text-[#0B172A]">مقر المؤسسة على الخريطة</h2>{config.headOfficeAddress && <p className="mt-2 text-sm text-slate-600">{config.headOfficeAddress}</p>}</div>
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="mw-btn-brass inline-flex min-h-10 items-center rounded-lg px-4 py-2 text-sm font-bold">فتح الاتجاهات في Google Maps</a>
      </div>
      {apiKey && !mapError ? <div ref={mapElement} className="h-80 overflow-hidden rounded-xl border border-slate-200" aria-label="خريطة مقر المؤسسة"/> : <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">{mapError ? 'تعذر تحميل الخريطة. تحقق من مفتاح Google Maps وصلاحياته.' : 'الخريطة التفاعلية غير مفعلة حاليًا. يمكنك فتح الموقع مباشرة في Google Maps.'}</div>}
    </div>
  </section>;
}
