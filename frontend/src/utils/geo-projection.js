/* Projection مشترک نقشهٔ ایران — منبع واحد برای مولد داده (scripts/build-iran-geo.mjs) و ران‌تایم.
   روش: Equirectangular با موازی الکمبری الکتاب φ0=32.5° (استاندارد رایج برای نقشهٔ کشوری ایران؛
   نسبت طول/عرض در سراسر کشور بین عرض‌های ۲۵–۴۰ درجه به‌صورت یکنواخت تصحیح می‌شود).
   y محور به پایین (مختصات SVG). */

export const PROJECTION_DEFAULTS = { phi0: 32.5, lon0: 43.5, latMax: 39.8, k: 61.4 };

export function makeProjection(params = {}) {
  const p = { ...PROJECTION_DEFAULTS, ...params };
  const cosPhi = Math.cos((p.phi0 * Math.PI) / 180);
  const project = ([lon, lat]) => [(lon - p.lon0) * cosPhi * p.k, (p.latMax - lat) * p.k];
  const unproject = ([x, y]) => [x / (cosPhi * p.k) + p.lon0, p.latMax - y / p.k];
  return { ...p, cosPhi, project, unproject };
}
