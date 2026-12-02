export function mapPlaceFilter(query) {
  const filter = { status: 'active' };
  for (const key of ['category', 'priceRange', 'setting']) if (query[key]) filter[key] = query[key];
  if (query.moods?.length) filter.moods = { $all: query.moods };
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = ['name', 'address', 'description'].map((key) => ({ [key]: { $regex: escaped, $options: 'i' } }));
  }
  if (query.lat !== undefined) filter.location = { $geoWithin: { $centerSphere: [[query.lng, query.lat], (query.radiusKm || 25) / 6371.0088] } };
  if (query.west !== undefined) {
    // Numeric coordinate bounds avoid hemisphere-complement behavior for large
    // GeoJSON polygons, and also handle map areas crossing the date line.
    filter['location.coordinates.1'] = { $gte: query.south, $lte: query.north };
    const longitude = 'location.coordinates.0';
    const within = query.west < query.east ? { [longitude]: { $gte: query.west, $lte: query.east } }
      : { $or: [{ [longitude]: { $gte: query.west } }, { [longitude]: { $lte: query.east } }] };
    filter.$and = [within];
  }
  return filter;
}
