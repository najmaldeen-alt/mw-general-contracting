declare global {
  interface Window {
    google?: any;
    __mwGoogleMapsPromise?: Promise<any>;
  }
}

export function loadGoogleMaps(apiKey: string): Promise<any> {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (window.__mwGoogleMapsPromise) return window.__mwGoogleMapsPromise;
  if (!apiKey) return Promise.reject(new Error('GOOGLE_MAPS_KEY_MISSING'));

  window.__mwGoogleMapsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-mw-google-maps]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps), { once: true });
      existing.addEventListener('error', () => reject(new Error('GOOGLE_MAPS_LOAD_FAILED')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.dataset.mwGoogleMaps = 'true';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => {
      window.__mwGoogleMapsPromise = undefined;
      reject(new Error('GOOGLE_MAPS_LOAD_FAILED'));
    };
    document.head.appendChild(script);
  });
  return window.__mwGoogleMapsPromise;
}
