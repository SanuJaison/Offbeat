/** Lowercase, accent-free, punctuation-free form used to spot duplicate places. */
export function nameKeyFor(name) {
  return String(name)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** URL-safe identifier derived from the name. */
export function slugify(name, fallback = 'place') {
  const slug = nameKeyFor(name).replace(/\s+/g, '-');
  return slug || fallback;
}

/** Escapes user input before it is used inside a regular expression. */
export function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
