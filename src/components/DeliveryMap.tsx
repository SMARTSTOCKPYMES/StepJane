import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { STORE_ORIGIN } from '../data/seedCatalog';
import { buildGoogleMapsUrl } from '../utils/commerce';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface RouteOverlayProps {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
}

const RouteOverlay: React.FC<RouteOverlayProps> = ({
  originLat,
  originLng,
  destLat,
  destLng,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  useEffect(() => {
    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originLat},${originLng}->${destLat},${destLng}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) return;
        const route = routes[0];
        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#9D2B53',
            strokeOpacity: 0.9,
            strokeWeight: 4,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (route.viewport) {
          map.fitBounds(route.viewport);
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

interface DeliveryMapProps {
  customerLat: number;
  customerLng: number;
  driverLat?: number;
  driverLng?: number;
  interactivePicker?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}

export const DeliveryMap: React.FC<DeliveryMapProps> = ({
  customerLat,
  customerLng,
  driverLat,
  driverLng,
  interactivePicker = false,
  onPickLocation,
  heightClass = 'h-64',
}) => {
  const [mapLoadError, setMapLoadError] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapLoadError(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const mapsLink = buildGoogleMapsUrl(customerLat, customerLng);

  if (!MAPS_API_KEY || mapLoadError) {
    return (
      <div className={`w-full ${heightClass} rounded-xl border border-[#E8E1E0] bg-[#F6EFEF] p-5 flex flex-col justify-between`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#9D2B53] flex items-center gap-1.5">
              <MapPin className="w-4 h-4" />
              <span>Coordenadas de entrega</span>
            </p>
            <p className="mt-1 font-mono text-xs text-[#1C191A] tabular-nums">
              {customerLat.toFixed(6)}, {customerLng.toFixed(6)}
            </p>
            {typeof driverLat === 'number' && typeof driverLng === 'number' && (
              <p className="mt-1 font-mono text-xs text-[#5C5456] tabular-nums">
                Repartidor: {driverLat.toFixed(5)}, {driverLng.toFixed(5)}
              </p>
            )}
          </div>
          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E8E1E0] text-xs font-medium text-[#1C191A] hover:text-[#9D2B53]"
          >
            <span>Abrir en Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <p className="text-xs text-[#6B6264]">
          El enlace directo abre la ubicación exacta en Google Maps para tu ruta en tiempo real.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#E8E1E0] bg-[#F3EFEF]`}>
        <APIProvider apiKey={MAPS_API_KEY} language="es" region="EC">
          <GoogleMap
            defaultCenter={{ lat: customerLat, lng: customerLng }}
            defaultZoom={14}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            disableDefaultUI={false}
            onClick={(ev) => {
              if (interactivePicker && onPickLocation && ev.detail.latLng) {
                onPickLocation(ev.detail.latLng.lat, ev.detail.latLng.lng);
              }
            }}
            style={{ width: '100%', height: '100%' }}
          >
            {/* Store Origin */}
            {!interactivePicker && (
              <AdvancedMarker position={{ lat: STORE_ORIGIN.lat, lng: STORE_ORIGIN.lng }} title={STORE_ORIGIN.label}>
                <Pin background="#1C191A" borderColor="#1C191A" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}

            {/* Customer Delivery Location */}
            <AdvancedMarker position={{ lat: customerLat, lng: customerLng }} title="Tu ubicación de entrega">
              <Pin background="#9D2B53" borderColor="#781E3E" glyphColor="#FFFFFF" />
            </AdvancedMarker>

            {/* Live Driver Marker */}
            {!interactivePicker && typeof driverLat === 'number' && typeof driverLng === 'number' && (
              <AdvancedMarker position={{ lat: driverLat, lng: driverLng }} title="Repartidor en camino">
                <div className="px-2.5 py-1 rounded-lg bg-[#1C191A] text-white text-[11px] font-semibold shadow-md flex items-center gap-1 border border-white">
                  <Navigation className="w-3 h-3 text-[#F2B5C8]" />
                  <span>Repartidor</span>
                </div>
              </AdvancedMarker>
            )}

            {/* Route Polyline */}
            {!interactivePicker && (
              <RouteOverlay
                originLat={typeof driverLat === 'number' ? driverLat : STORE_ORIGIN.lat}
                originLng={typeof driverLng === 'number' ? driverLng : STORE_ORIGIN.lng}
                destLat={customerLat}
                destLng={customerLng}
              />
            )}
          </GoogleMap>
        </APIProvider>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5456]">
        <span className="font-mono tabular-nums">
          GPS: {customerLat.toFixed(5)}, {customerLng.toFixed(5)}
        </span>
        <a
          href={mapsLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#9D2B53] hover:underline"
        >
          <span>Abrir en Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};
