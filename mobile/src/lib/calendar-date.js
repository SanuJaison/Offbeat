// Visit dates are calendar days. Formatting their stored UTC timestamp as a
// local instant can move the displayed day in time zones such as UTC+14.
export function shortCalendarDate(value, locale) {
  if (value === null || value === undefined) return '';
  let day;
  if (typeof value === 'string') day = value.slice(0, 10);
  else { const parsed = new Date(value); if (!Number.isFinite(parsed.getTime())) return ''; day = parsed.toISOString().slice(0, 10); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const date = new Date(`${day}T12:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return '';
  return date.toLocaleDateString(locale, { timeZone: 'UTC', month: 'short', day: 'numeric', year: date.getUTCFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
}
