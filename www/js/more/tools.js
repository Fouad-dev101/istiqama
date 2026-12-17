// Small pure calculators: Qibla, distance, Zakat.
const R = Math.PI / 180, KAABA = { lat: 21.4225, lng: 39.8262 };
export function qiblaBearing(lat, lng) {
  const dl = (KAABA.lng - lng) * R, p1 = lat * R, p2 = KAABA.lat * R;
  const y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) / R + 360) % 360;
}
export function distanceKm(lat, lng) {
  const dp = (KAABA.lat - lat) * R, dl = (KAABA.lng - lng) * R, a = Math.sin(dp / 2) ** 2 + Math.cos(lat * R) * Math.cos(KAABA.lat * R) * Math.sin(dl / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
/** Educational Zakat estimate. All amounts in one currency; the user supplies prices. */
export function zakat(i) {
  const n = x => { x = Number(x); return isFinite(x) && x > 0 ? x : 0 };
  const assets = n(i.cash) + n(i.goldG) * n(i.goldPrice) + n(i.silverG) * n(i.silverPrice) + n(i.invest) + n(i.business) + n(i.receivables);
  const net = Math.max(0, assets - n(i.debts));
  const basis = i.basis === 'gold' ? 'gold' : 'silver';
  const nisab = basis === 'gold' ? n(i.goldNisabG) * n(i.goldPrice) : n(i.silverNisabG) * n(i.silverPrice);
  const reached = nisab > 0 && net >= nisab;
  return { assets, net, nisab, basis, reached, due: reached ? net * 0.025 : 0, needsPrice: nisab === 0 };
}
