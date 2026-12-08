const URL_ = process.env.MAGAZYN_URL || 'https://bkhcprjbfzwoasyzmnve.supabase.co', KEY = process.env.MAGAZYN_KEY || 'sb_publishable_7K2KOKzZ-INj_Xq6osrXQw_gCrKZB9R';
const H = { apikey: KEY };
if (/^eyJ/.test(KEY)) H.Authorization = 'Bearer ' + KEY;
const DAY = 864e5, d2n = s => Math.floor(Date.parse(s) / DAY);
async function all(table, order) {
  const out = [];
  for (let off = 0; off < 10000; off += 1000) {
    const r = await fetch(URL_ + '/rest/v1/' + table + '?select=*&order=' + order + '&limit=1000&offset=' + off, { headers: H, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(table + ' HTTP ' + r.status);
    const j = await r.json(); out.push(...j);
    if (j.length < 1000) break;
  }
  return out;
}
// ta sama logika co core.js w aplikacji Magazyn
function calc(it, logs, today) {
  const L = logs.filter(l => l.item === it.id).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const buys = L.filter(l => l.type === 'buy'), uses = L.filter(l => l.type === 'use');
  const bought = buys.reduce((s, l) => s + (+l.qty), 0), used = uses.reduce((s, l) => s + (+l.qty), 0);
  const stock = Math.max(0, bought - used), spent = buys.reduce((s, l) => s + l.qty * l.price, 0);
  const avgP = bought ? spent / bought : 0;
  let rate = null, days = null;
  if (uses.length >= 2 && buys.length) rate = used / Math.max(1, d2n(uses[uses.length - 1].date) - d2n(buys[0].date));
  if (rate > 0 && L.length) { const since = d2n(today) - d2n(L[L.length - 1].date); days = Math.round(stock / rate - Math.max(0, since)); }
  const below = it.min_stock > 0 && buys.length > 0 && stock < it.min_stock;
  if (below) days = 0;
  return { stock, days, below, buys: buys.length, monthCost: rate ? rate * 30 * avgP : 0 };
}
module.exports = async (req, res) => {
  try {
    const [items, logs] = await Promise.all([all('items', 'name'), all('logs', 'date')]);
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
    const rows = items.map(i => ({ i, c: calc(i, logs, today) }));
    const list = rows.filter(x => x.c.days !== null).sort((a, b) => a.c.days - b.c.days).slice(0, 6)
      .map(x => ({ n: x.i.name, u: x.i.unit || '', s: Math.round(x.c.stock * 10) / 10, d: x.c.days, b: x.c.below, min: +x.i.min_stock || 0 }));
    const stock = rows.filter(x => x.c.buys > 0).map(x => ({ n: x.i.name, u: x.i.unit || '', s: Math.round(x.c.stock * 10) / 10, c: x.i.cat || '', low: x.c.below }))
      .sort((a, b) => (a.c || '~').localeCompare(b.c || '~', 'pl') || a.n.localeCompare(b.n, 'pl'));
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ ok: true, items: list, stock, total: items.length, month: rows.reduce((s, x) => s + x.c.monthCost, 0) });
  } catch (e) { res.setHeader('Cache-Control', 's-maxage=15'); res.status(200).json({ ok: false, items: [], err: e.message }); }
};
