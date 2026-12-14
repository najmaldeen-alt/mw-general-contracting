import { useEffect, useRef } from 'react';
import { loadGoogleMaps } from '../src/shared/google-maps.ts';

interface Props {
  apiKey: string;
  address: string;
  lat: number | null | undefined;
  lng: number | null | undefined;
  placeId?: string;
  onChange: (next: { address: string; lat: number | null; lng: number | null; placeId: string }) => void;
}

export function HeadOfficeMapPicker(props: Props) {
  const mapElement = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const changeRef = useRef(props.onChange);
  changeRef.current = props.onChange;

  useEffect(() => {
    if (!props.apiKey || !mapElement.current) return;
    let autocompleteListener: any;
    let clickListener: any;
    let disposed = false;
    loadGoogleMaps(props.apiKey).then((maps) => {
      if (disposed || !mapElement.current) return;
      const initial = props.lat != null && props.lng != null
        ? { lat: props.lat, lng: props.lng }
        : { lat: 24.7136, lng: 46.6753 };
      const map = new maps.Map(mapElement.current, { center: initial, zoom: props.lat != null && props.lng != null ? 16 : 10, mapTypeControl: false });
      mapRef.current = map;
      const marker = new maps.Marker({ map, position: props.lat != null && props.lng != null ? initial : undefined, draggable: true });
      markerRef.current = marker;
      clickListener = map.addListener('click', (event: any) => {
        if (!event.latLng) return;
        const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        marker.setPosition(point);
        changeRef.current({ address: searchInput.current?.value || '', ...point, placeId: '' });
      });
      marker.addListener('dragend', () => {
        const point = marker.getPosition();
        if (point) changeRef.current({ address: searchInput.current?.value || '', lat: point.lat(), lng: point.lng(), placeId: '' });
      });
      if (searchInput.current) {
        const autocomplete = new maps.places.Autocomplete(searchInput.current, { fields: ['formatted_address', 'geometry', 'place_id'] });
        autocompleteListener = autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          const point = place.geometry?.location;
          if (!point) return;
          const position = { lat: point.lat(), lng: point.lng() };
          marker.setPosition(position);
          map.setCenter(position);
          map.setZoom(16);
          changeRef.current({ address: place.formatted_address || searchInput.current?.value || '', ...position, placeId: place.place_id || '' });
        });
      }
    }).catch(() => undefined);
    return () => {
      disposed = true;
      autocompleteListener?.remove();
      clickListener?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [props.apiKey]);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || props.lat == null || props.lng == null) return;
    const position = { lat: props.lat, lng: props.lng };
    markerRef.current.setPosition(position);
    mapRef.current.setCenter(position);
  }, [props.lat, props.lng]);

  if (!props.apiKey) {
    return <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">مفتاح Google Maps غير مضبوط بعد.</p>
      <p className="text-xs leading-relaxed text-amber-800">أضف VITE_GOOGLE_MAPS_API_KEY في إعدادات Render لتفعيل البحث والخريطة. يمكنك إدخال الإحداثيات يدويًا.</p>
      <input value={props.address} onChange={e => props.onChange({ address: e.target.value, lat: props.lat ?? null, lng: props.lng ?? null, placeId: props.placeId || '' })} placeholder="عنوان المقر" className="w-full rounded border border-slate-300 px-3 py-2 text-sm"/>
      <div className="grid grid-cols-2 gap-2">
        <input aria-label="خط العرض" type="number" step="any" value={props.lat ?? ''} onChange={e => props.onChange({ address: props.address, lat: e.target.value === '' ? null : Number(e.target.value), lng: props.lng ?? null, placeId: props.placeId || '' })} placeholder="Latitude" className="rounded border border-slate-300 px-2 py-2 text-sm"/>
        <input aria-label="خط الطول" type="number" step="any" value={props.lng ?? ''} onChange={e => props.onChange({ address: props.address, lat: props.lat ?? null, lng: e.target.value === '' ? null : Number(e.target.value), placeId: props.placeId || '' })} placeholder="Longitude" className="rounded border border-slate-300 px-2 py-2 text-sm"/>
      </div>
    </div>;
  }

  return <div className="space-y-3">
    <input ref={searchInput} defaultValue={props.address} onChange={e => props.onChange({ address: e.target.value, lat: props.lat ?? null, lng: props.lng ?? null, placeId: '' })} placeholder="ابحث عن عنوان المقر في Google Maps" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"/>
    <div ref={mapElement} className="h-72 w-full overflow-hidden rounded-lg border border-slate-200" aria-label="خريطة تحديد مقر المؤسسة"/>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <label className="text-xs text-slate-600">خط العرض<input type="number" step="any" value={props.lat ?? ''} onChange={e => props.onChange({ address: props.address, lat: e.target.value === '' ? null : Number(e.target.value), lng: props.lng ?? null, placeId: '' })} className="mt-1 w-full rounded border border-slate-300 px-2 py-2 text-sm"/></label>
      <label className="text-xs text-slate-600">خط الطول<input type="number" step="any" value={props.lng ?? ''} onChange={e => props.onChange({ address: props.address, lat: props.lat ?? null, lng: e.target.value === '' ? null : Number(e.target.value), placeId: '' })} className="mt-1 w-full rounded border border-slate-300 px-2 py-2 text-sm"/></label>
      <label className="text-xs text-slate-600">Google Place ID<input value={props.placeId || ''} readOnly className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-2 py-2 text-xs"/></label>
    </div>
    <p className="text-xs text-slate-500">ابحث عن العنوان أو انقر على الخريطة أو اسحب الدبوس لتحديد الموقع. لن تظهر الخريطة للزوار قبل حفظ إحداثيات صحيحة.</p>
  </div>;
}
