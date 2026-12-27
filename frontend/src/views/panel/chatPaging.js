// Pure helpers for paging chat posts. The backend returns the newest PAGE_SIZE posts, or the PAGE_SIZE posts
// strictly older than `before`, always in ascending id order.
export const PAGE_SIZE = 50;

// Newer refresh (newest page `fresh`) replaces the overlap but keeps older posts already loaded.
export function mergeMessages(prev, fresh) {
  const newest = fresh[0];
  if (!newest) return fresh;
  return [...prev.filter((m) => m.id < newest.id), ...fresh];
}

// Older page is prepended; posts already visible are never duplicated or reordered.
export function prependOlder(prev, older) {
  const known = new Set(prev.map((m) => m.id));
  return [...older.filter((m) => !known.has(m.id)), ...prev];
}
