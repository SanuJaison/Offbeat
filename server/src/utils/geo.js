export function distanceMeters(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const lat = radians(b[1] - a[1]); const lng = radians(b[0] - a[0]);
  const h = Math.min(1, Math.max(0, Math.sin(lat / 2) ** 2 + Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(lng / 2) ** 2));
  return 6371008.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
