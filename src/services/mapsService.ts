import { TaskLocation, OptimizedRoute, RouteLeg, ClaudePixelResponse } from '../types';
import { buildTransform, transformAccuracyMeters } from './coordinateTransform';

const GEOCODING_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const DIRECTIONS_URL = 'https://maps.googleapis.com/maps/api/directions/json';

// Istanbul bounding box — coordinates outside it are considered invalid
const ISTANBUL = { minLat: 40.75, maxLat: 41.45, minLng: 28.40, maxLng: 29.95 };

function inIstanbul(lat: number, lng: number): boolean {
  return lat >= ISTANBUL.minLat && lat <= ISTANBUL.maxLat &&
         lng >= ISTANBUL.minLng && lng <= ISTANBUL.maxLng;
}

// Landmark names like road codes or abbreviations aren't suitable for geocoding
function isUsableLandmark(name: string): boolean {
  const n = name.trim();
  if (n.length < 5) return false;                    // too short
  if (/^[A-Z0-9\-\/]+$/.test(n)) return false;      // e.g. D100, O-1, E5, TEM
  if (/^\d/.test(n)) return false;                   // starts with a digit
  if (n.split(' ').length === 1 && n.length < 7) return false; // short single word
  return true;
}

/**
 * New flow:
 * 1. Geocode the landmarks received from Claude
 * 2. Build a coordinate transform function
 * 3. Convert each pin's pixel position to GPS
 * 4. Return the TaskLocation list
 */
export async function processPixelData(
  pixelData: ClaudePixelResponse,
  apiKey: string
): Promise<{ locations: TaskLocation[]; accuracyMeters: number }> {
  // 1. Filter and geocode the landmarks
  const usable = pixelData.landmarks.filter((l) => isUsableLandmark(l.name));
  const geocodedLandmarks = await geocodeLandmarks(usable, apiKey);

  // Get valid landmarks within Istanbul's bounds
  const validLandmarks = geocodedLandmarks.filter(
    (l) => l.lat != null && l.lng != null && inIstanbul(l.lat!, l.lng!)
  );

  if (validLandmarks.length < 2) {
    throw new Error(
      `Haritadaki yer isimlerinden yalnızca ${validLandmarks.length} tanesi geocode edilebildi. ` +
      'En az 2 gerekli. Daha fazla yer ismi görünen bir yakınlaştırma seviyesinde deneyin.'
    );
  }

  // 2. Build coordinate transform function
  const transform = buildTransform(
    validLandmarks.map((l) => ({ x: l.x, y: l.y, lat: l.lat!, lng: l.lng! }))
  );

  if (!transform) {
    throw new Error('Koordinat dönüşümü hesaplanamadı.');
  }

  // 3. Measure transform accuracy
  const accuracy = transformAccuracyMeters(
    validLandmarks.map((l) => ({ x: l.x, y: l.y, lat: l.lat!, lng: l.lng! })),
    transform
  );

  // 4. Convert each pin to GPS — filter out anything outside Istanbul
  const locations: TaskLocation[] = pixelData.pins
    .map((pin, index) => {
      const gps = transform(pin.x, pin.y);
      return {
        id: `pin_${index}_${Date.now()}`,
        address: `Görev #${index + 1}`,
        color: pin.color as any,
        count: pin.count ?? 1,
        lat: gps.lat,
        lng: gps.lng,
        geocoded: inIstanbul(gps.lat, gps.lng),
        pixelX: pin.x,
        pixelY: pin.y,
      };
    })
    .filter((loc) => loc.geocoded); // discard anything outside Istanbul

  return { locations, accuracyMeters: accuracy };
}

async function geocodeLandmarks(
  landmarks: ClaudePixelResponse['landmarks'],
  apiKey: string
): Promise<Array<{ name: string; x: number; y: number; lat?: number; lng?: number }>> {
  // Parallel geocoding — split into batches of max 10 to avoid hitting the rate limit
  const results = [];
  const BATCH = 10;
  for (let i = 0; i < landmarks.length; i += BATCH) {
    const batch = landmarks.slice(i, i + BATCH);
    const batchResults = await Promise.all(
      batch.map((lm) => geocodeSingleLandmark(lm, apiKey))
    );
    results.push(...batchResults);
    if (i + BATCH < landmarks.length) {
      await new Promise((r) => setTimeout(r, 200)); // pause between batches for rate limiting
    }
  }
  return results;
}

async function geocodeSingleLandmark(
  landmark: { name: string; x: number; y: number },
  apiKey: string
): Promise<{ name: string; x: number; y: number; lat?: number; lng?: number }> {
  try {
    const query = encodeURIComponent(`${landmark.name}, İstanbul, Türkiye`);
    const url = `${GEOCODING_URL}?address=${query}&key=${apiKey}&region=tr&language=tr`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.results.length > 0) {
      const { lat, lng } = data.results[0].geometry.location;
      return { ...landmark, lat, lng };
    }
  } catch {}
  return landmark; // geocoding failed, no lat/lng
}

export async function optimizeRoute(
  startLat: number,
  startLng: number,
  locations: TaskLocation[],
  apiKey: string
): Promise<OptimizedRoute> {
  const valid = locations.filter((l) => l.geocoded && l.lat != null && l.lng != null);
  if (valid.length === 0) throw new Error('Optimize edilecek konum yok.');
  if (valid.length === 1) return buildSingleStopRoute(startLat, startLng, valid[0]);

  // Google Directions API — waypoint optimization (max 25 stops)
  const origin = `${startLat},${startLng}`;
  const waypointsStr = valid.map((l) => `${l.lat},${l.lng}`).join('|');

  const url =
    `${DIRECTIONS_URL}?origin=${origin}` +
    `&destination=${origin}` +
    `&waypoints=optimize:true|${waypointsStr}` +
    `&key=${apiKey}&language=tr`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK') {
    return localTSPRoute(startLat, startLng, valid);
  }

  const route = data.routes[0];
  const waypointOrder: number[] = route.waypoint_order;
  const orderedLocations = waypointOrder.map((i) => valid[i]);

  const legs: RouteLeg[] = route.legs.slice(0, -1).map((leg: any, i: number) => ({
    from: i === 0
      ? ({ address: 'Mevcut Konum', geocoded: true, lat: startLat, lng: startLng } as TaskLocation)
      : orderedLocations[i - 1],
    to: orderedLocations[i],
    distanceMeters: leg.distance.value,
    durationSeconds: leg.duration.value,
  }));

  return {
    orderedLocations,
    waypointOrder,
    totalDistanceMeters: route.legs.slice(0, -1).reduce((s: number, l: any) => s + l.distance.value, 0),
    totalDurationSeconds: route.legs.slice(0, -1).reduce((s: number, l: any) => s + l.duration.value, 0),
    polylinePoints: decodePolyline(route.overview_polyline.points),
    legs,
  };
}

// ── Local TSP (fallback if Google Directions fails) ──────────────────

function localTSPRoute(
  startLat: number,
  startLng: number,
  locations: TaskLocation[]
): OptimizedRoute {
  const remaining = [...locations];
  const ordered: TaskLocation[] = [];
  let curLat = startLat, curLng = startLng;

  while (remaining.length > 0) {
    let nearestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineDistance(curLat, curLng, remaining[i].lat!, remaining[i].lng!);
      if (d < minDist) { minDist = d; nearestIdx = i; }
    }
    const next = remaining.splice(nearestIdx, 1)[0];
    ordered.push(next);
    curLat = next.lat!; curLng = next.lng!;
  }

  twoOpt(ordered, startLat, startLng);

  const legs: RouteLeg[] = ordered.map((loc, i) => {
    const fromLat = i === 0 ? startLat : ordered[i - 1].lat!;
    const fromLng = i === 0 ? startLng : ordered[i - 1].lng!;
    const dist = haversineDistance(fromLat, fromLng, loc.lat!, loc.lng!);
    return {
      from: i === 0
        ? ({ address: 'Mevcut Konum', geocoded: true, lat: startLat, lng: startLng } as TaskLocation)
        : ordered[i - 1],
      to: loc,
      distanceMeters: dist,
      durationSeconds: Math.round(dist / 8.33),
    };
  });

  return {
    orderedLocations: ordered,
    waypointOrder: ordered.map((_, i) => i),
    totalDistanceMeters: legs.reduce((s, l) => s + l.distanceMeters, 0),
    totalDurationSeconds: legs.reduce((s, l) => s + l.durationSeconds, 0),
    polylinePoints: [],
    legs,
  };
}

function buildSingleStopRoute(
  startLat: number, startLng: number, location: TaskLocation
): OptimizedRoute {
  const dist = haversineDistance(startLat, startLng, location.lat!, location.lng!);
  return {
    orderedLocations: [location],
    waypointOrder: [0],
    totalDistanceMeters: dist,
    totalDurationSeconds: Math.round(dist / 8.33),
    polylinePoints: [],
    legs: [{
      from: { address: 'Mevcut Konum', geocoded: true, lat: startLat, lng: startLng } as TaskLocation,
      to: location,
      distanceMeters: dist,
      durationSeconds: Math.round(dist / 8.33),
    }],
  };
}

function twoOpt(locations: TaskLocation[], sLat: number, sLng: number): void {
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < locations.length - 1; i++) {
      for (let j = i + 1; j < locations.length; j++) {
        const before = routeDistance(locations, sLat, sLng);
        locations.splice(i, j - i + 1, ...locations.slice(i, j + 1).reverse());
        if (routeDistance(locations, sLat, sLng) < before) {
          improved = true;
        } else {
          locations.splice(i, j - i + 1, ...locations.slice(i, j + 1).reverse());
        }
      }
    }
  }
}

function routeDistance(locs: TaskLocation[], sLat: number, sLng: number): number {
  let total = 0;
  let prev = { lat: sLat, lng: sLng };
  for (const loc of locs) {
    total += haversineDistance(prev.lat, prev.lng, loc.lat!, loc.lng!);
    prev = { lat: loc.lat!, lng: loc.lng! };
  }
  return total;
}

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number) { return (deg * Math.PI) / 180; }

function decodePolyline(encoded: string): Array<{ lat: number; lng: number }> {
  const poly: Array<{ lat: number; lng: number }> = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b: number, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sn`;
  const min = Math.floor(seconds / 60);
  if (min < 60) return `${min} dk`;
  return `${Math.floor(min / 60)} sa ${min % 60} dk`;
}

export function buildGoogleMapsUrl(
  startLat: number, startLng: number,
  orderedLocations: TaskLocation[]
): string {
  const valid = orderedLocations.filter((l) => l.lat != null && l.lng != null);

  // Path-based format: /start/wp1/wp2/.../dest
  // This format exceeds the 9-stop limit of the ?waypoints= format, supports 25+ stops
  const points = [
    `${startLat.toFixed(6)},${startLng.toFixed(6)}`,
    ...valid.map((l) => `${l.lat!.toFixed(6)},${l.lng!.toFixed(6)}`),
  ];

  return `https://www.google.com/maps/dir/${points.join('/')}`;
}
