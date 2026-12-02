export const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

// MapLibre evaluates native modules during import. Expo Go must never import it.
export function loadNativeMap(isExpoGo, load) {
  if (isExpoGo) return null;
  try { return load(); } catch { return null; }
}

export function mapSpots(spots = []) {
  return spots.filter((spot) => {
    const { latitude, longitude } = spot?.coordinates || {};
    return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  });
}

export const supportsMapProjection = (spots) => spots.every((spot) => Math.abs(spot.coordinates.latitude) <= 85.05112878);
const clampLatitude = (latitude) => Math.max(-85.05112878, Math.min(85.05112878, latitude));
const mercatorY = (latitude) => {
  const radians = clampLatitude(latitude) * Math.PI / 180;
  return (1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2;
};
const wrapLongitude = (longitude) => ((longitude + 180) % 360 + 360) % 360 - 180;

// Fit the short longitude arc, including places on either side of the date line.
// Mercator framing avoids native bounds APIs treating that arc as a whole world.
export function mapCamera(spots, width = 320, height = 330, center) {
  const points = mapSpots(spots);
  if (!points.length) {
    const [focus] = mapSpots([{ coordinates: center }]);
    // An empty community still has a browsable map. Only use device coordinates
    // after the user explicitly requests Near me; otherwise show a world view.
    return {
      center: focus ? [focus.coordinates.longitude, clampLatitude(focus.coordinates.latitude)] : [0, 20],
      zoom: focus ? 12 : 1,
      bearing: 0,
      pitch: 0,
    };
  }
  const longitude = points.map((spot) => (spot.coordinates.longitude + 360) % 360).sort((a, b) => a - b);
  let largestGap = -1; let start = longitude[0];
  for (let index = 0; index < longitude.length; index++) {
    const next = index === longitude.length - 1 ? longitude[0] + 360 : longitude[index + 1];
    if (next - longitude[index] > largestGap) { largestGap = next - longitude[index]; start = next % 360; }
  }
  const span = 360 - largestGap;
  const y = points.map((spot) => mercatorY(spot.coordinates.latitude));
  const north = Math.min(...y); const south = Math.max(...y);
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - north - south))) * 180 / Math.PI;
  const innerWidth = Math.max(1, (Number.isFinite(width) ? width : 320) - 104);
  const innerHeight = Math.max(1, (Number.isFinite(height) ? height : 330) - 104);
  const xZoom = span > 0 ? Math.log2(innerWidth / (512 * span / 360)) : Infinity;
  const yZoom = south > north ? Math.log2(innerHeight / (512 * (south - north))) : Infinity;
  const zoom = Math.min(13, xZoom, yZoom);
  // Native minimum zoom is zero. Do not silently crop far-apart results.
  if (zoom < 0) return null;
  return { center: [wrapLongitude(start + span / 2), latitude], zoom, bearing: 0, pitch: 0 };
}
