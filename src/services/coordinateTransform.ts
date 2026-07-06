/**
 * Converts pixel coordinates to GPS coordinates.
 *
 * Method: uses the pixel + GPS coordinates of landmarks on the map to
 * compute an affine transform matrix. This matrix is then applied to all pins.
 *
 * Why this works correctly:
 * - A Google Maps screenshot is a flat projection
 * - For small areas (~10km) Mercator distortion is negligible
 * - A minimum of 2 landmarks is enough; more improves error tolerance
 */

interface GeoPoint {
  x: number;   // pixel - from the left edge
  y: number;   // pixel - from the top edge
  lat: number;
  lng: number;
}

interface TransformResult {
  lat: number;
  lng: number;
}

function median(arr: number[]): number {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Produce a pixel→GPS transform function from N landmark points.
 * At least 2 points are required. If there are more points, using
 * the median makes it robust against outliers.
 */
export function buildTransform(
  landmarks: GeoPoint[]
): ((px: number, py: number) => TransformResult) | null {
  // Filter out landmarks that failed geocoding
  const valid = landmarks.filter(
    (l) => l.lat != null && l.lng != null && isFinite(l.lat) && isFinite(l.lng)
  );

  if (valid.length < 2) return null;

  // Calculate scale factors from all landmark pairs
  const latPerPixelY: number[] = [];
  const lngPerPixelX: number[] = [];

  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      const p1 = valid[i];
      const p2 = valid[j];

      const dy = p2.y - p1.y;
      const dx = p2.x - p1.x;

      // Skip if the pixel difference is too small to be reliable
      if (Math.abs(dy) > 15) {
        latPerPixelY.push((p2.lat - p1.lat) / dy);
      }
      if (Math.abs(dx) > 15) {
        lngPerPixelX.push((p2.lng - p1.lng) / dx);
      }
    }
  }

  if (latPerPixelY.length === 0 || lngPerPixelX.length === 0) {
    // If landmarks are only one-directional, use a simple average
    if (valid.length >= 2) {
      const scaleY = (valid[valid.length - 1].lat - valid[0].lat) /
                     (valid[valid.length - 1].y - valid[0].y || 1);
      const scaleX = (valid[valid.length - 1].lng - valid[0].lng) /
                     (valid[valid.length - 1].x - valid[0].x || 1);
      const ref = valid[0];
      return (px, py) => ({
        lat: ref.lat + (py - ref.y) * scaleY,
        lng: ref.lng + (px - ref.x) * scaleX,
      });
    }
    return null;
  }

  // Median scale — robust against outliers
  const scaleLatY = median(latPerPixelY);
  const scaleLngX = median(lngPerPixelX);

  // Use the landmark centroid as the reference point
  const refX = valid.reduce((s, p) => s + p.x, 0) / valid.length;
  const refY = valid.reduce((s, p) => s + p.y, 0) / valid.length;
  const refLat = valid.reduce((s, p) => s + p.lat, 0) / valid.length;
  const refLng = valid.reduce((s, p) => s + p.lng, 0) / valid.length;

  return (px: number, py: number) => ({
    lat: refLat + (py - refY) * scaleLatY,
    lng: refLng + (px - refX) * scaleLngX,
  });
}

/**
 * Compute transform quality (average error in meters).
 * Measures error by predicting each landmark's own coordinates.
 */
export function transformAccuracyMeters(
  landmarks: GeoPoint[],
  transform: (px: number, py: number) => TransformResult
): number {
  if (landmarks.length < 3) return -1; // insufficient points

  let totalError = 0;
  let count = 0;

  for (const lm of landmarks) {
    const predicted = transform(lm.x, lm.y);
    const error = haversineMeters(lm.lat, lm.lng, predicted.lat, predicted.lng);
    totalError += error;
    count++;
  }

  return count > 0 ? totalError / count : -1;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}
