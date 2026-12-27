// Stage 6.7 closure: a class card may link to a teacher profile ONLY when the API returned a
// positive integer teacher id. There is no hard-coded default teacher (the old `|| 1` fallback
// attached orphaned classes to demo teacher 1). Returns null for anything else.
export function publicTeacherId(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? value : null;
  if (typeof value === 'string' && /^\d{1,15}$/.test(value.trim())) {
    const n = Number(value.trim());
    return n > 0 ? n : null;
  }
  return null;
}
