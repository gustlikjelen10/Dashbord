const KEY = process.env.TOMTOM_KEY;
const FROM = [51.4052, 19.7033];
const DEST = [
  ['Sulejów', 51.3555, 19.8826], ['Łódź', 51.7769, 19.4547], ['Warszawa', 52.2297, 21.0122],
  ['Bełchatów', 51.3668, 19.3569], ['Częstochowa', 50.8118, 19.1203]];
const rad = x => x * Math.PI / 180;
function arrow(la, lo) {
  const y = Math.sin(rad(lo - FROM[1])) * Math.cos(rad(la)), x = Math.cos(rad(FROM[0])) * Math.sin(rad(la)) - Math.sin(rad(FROM[0])) * Math.cos(rad(la)) * Math.cos(rad(lo - FROM[1]));
  const b = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round(b / 45) % 8];
}
async function route([n, la, lo]) {
  const u = 'https://api.tomtom.com/routing/1/calculateRoute/' + FROM.join(',') + ':' + la + ',' + lo + '/json?key=' + KEY + '&traffic=true&travelMode=car&computeTravelTimeFor=all';
  const r = await fetch(u, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(n + ' HTTP ' + r.status);
  const s = (await r.json()).routes[0].summary, delay = s.trafficDelayInSeconds || 0;
  return { n, a: arrow(la, lo), t: Math.round(s.travelTimeInSeconds / 60), free: Math.round((s.noTrafficTravelTimeInSeconds || s.travelTimeInSeconds - delay) / 60), d: Math.round(delay / 60), km: Math.round(s.lengthInMeters / 1000) };
}
module.exports = async (req, res) => {
  if (!KEY) return res.status(200).json({ ok: false, items: [], err: 'brak klucza (zmienna TOMTOM_KEY w Vercelu)' });
  const out = await Promise.allSettled(DEST.map(route));
  const items = out.filter(o => o.status === 'fulfilled').map(o => o.value);
  const errs = out.filter(o => o.status === 'rejected').map(o => o.reason.message);
  res.setHeader('Cache-Control', items.length ? 's-maxage=240, stale-while-revalidate=600' : 's-maxage=30');
  res.status(200).json({ ok: items.length > 0, items, err: errs[0] || '' });
};
