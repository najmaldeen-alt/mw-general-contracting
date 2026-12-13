import { APIProvider, AdvancedMarker, Map, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useRef } from 'react';

interface Props {
  apiKey: string;
  address: string;
  lat: number | null | undefined;
  lng: number | null | undefined;
  placeId?: string;
  onChange: (next: { address: string; lat: number | null; lng: number | null; placeId: string }) => void;
}

function PickerMap({ address, lat, lng, placeId, onChange }: Omit<Props, 'apiKey'>) {
  const places = useMapsLibrary('places');
  const inputRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const center = lat != null && lng != null ? { lat, lng } : { lat: 24.7136, lng: 46.6753 };

  useEffect(() => {
    if (!places || !inputRef.current) return;
    const autocomplete = new places.Autocomplete(inputRef.current, { fields: ['formatted_address', 'geometry', 'place_id'] });
    const listener = autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace();
      const location = place.geometry?.location;
      if (!location) return;
      changeRef.current({
        address: place.formatted_address || inputRef.current?.value || '',
        lat: location.lat(),
        lng: location.lng(),
        placeId: place.place_id || '',
      });
    });
    return () => listener.remove();
  }, [places]);

  return (
    <div className="space-y-3">
      <input ref={inputRef} defaultValue={address} placeholder="ابحث عن عنوان المقر في Google Maps" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      <div className="h-72 overflow-hidden rounded-lg border border-slate-200">
        <Map id="mw-head-office-picker" defaultCenter={center} defaultZoom={lat != null && lng != null ? 16 : 10} mapId="DEMO_MAP_ID" gestureHandling="greedy"
          onClick={(event) => {
            const point = event.detail.latLng;
            if (point) changeRef.current({ address, lat: point.lat, lng: point.lng, placeId: '' });
          }}>
          {lat != null && lng != null && <AdvancedMarker position={{ lat, lng }} />}
        </Map>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="text-xs text-slate-600">خط العرض<input type="number" step="any" value={lat ?? ''} onChange={e => onChange({ address, lat: e.target.value === '' ? null : Number(e.target.value), lng: lng ?? null, placeId: '' })} className="mt-1 w-full rounded border border-slate-300 px-2 py-2 text-sm" /></label>
        <label className="text-xs text-slate-600">خط الطول<input type="number" step="any" value={lng ?? ''} onChange={e => onChange({ address, lat: lat ?? null, lng: e.target.value === '' ? null : Number(e.target.value), placeId: '' })} className="mt-1 w-full rounded border border-slate-300 px-2 py-2 text-sm" /></label>
        <label className="text-xs text-slate-600">Google Place ID<input value={placeId || ''} readOnly className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-2 py-2 text-xs" /></label>
      </div>
      <p className="text-xs text-slate-500">ابحث عن العنوان أو انقر على الخريطة لتحديد الدبوس. لن تظهر الخريطة للزوار قبل حفظ إحداثيات صحيحة.</p>
    </div>
  );
}

export function HeadOfficeMapPicker(props: Props) {
  if (!props.apiKey) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-900">مفتاح Google Maps غير مضبوط بعد.</p>
        <p className="text-xs leading-relaxed text-amber-800">أضف VITE_GOOGLE_MAPS_API_KEY في إعدادات Render لتفعيل البحث والخريطة. يمكنك إدخال الإحداثيات يدويًا.</p>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="خط العرض" type="number" step="any" value={props.lat ?? ''} onChange={e => props.onChange({ address: props.address, lat: e.target.value === '' ? null : Number(e.target.value), lng: props.lng ?? null, placeId: props.placeId || '' })} placeholder="Latitude" className="rounded border border-slate-300 px-2 py-2 text-sm" />
          <input aria-label="خط الطول" type="number" step="any" value={props.lng ?? ''} onChange={e => props.onChange({ address: props.address, lat: props.lat ?? null, lng: e.target.value === '' ? null : Number(e.target.value), placeId: props.placeId || '' })} placeholder="Longitude" className="rounded border border-slate-300 px-2 py-2 text-sm" />
        </div>
      </div>
    );
  }
  return <APIProvider apiKey={props.apiKey} libraries={['places']}><PickerMap {...props} /></APIProvider>;
}
