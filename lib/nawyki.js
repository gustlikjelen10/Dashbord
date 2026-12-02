const URL_ = process.env.HABIT_URL || 'https://bkhcprjbfzwoasyzmnve.supabase.co', KEY = process.env.HABIT_KEY || 'sb_publishable_7K2KOKzZ-INj_Xq6osrXQw_gCrKZB9R';
const di = ts => { const p = new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }).split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 864e5; };
const H = { apikey: KEY };
if (/^eyJ/.test(KEY)) H.Authorization = 'Bearer ' + KEY;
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
module.exports = async (req, res) => {
  try {
    const [cats, ev] = await Promise.all([all('habit_cats', 't'), all('habit_events', 'ts')]);
    const now = Date.now(), today = di(now);
    const list = cats.map(c => {
      const mine = ev.filter(x => x.cat === c.id), slips = mine.filter(x => x.k === 's').map(x => +x.ts);
      const free = today - di(Math.max(+c.t, ...slips));
      const pts = [+c.t, ...slips].sort((a, b) => a - b); pts.push(now);
      let best = 0; for (let i = 1; i < pts.length; i++) best = Math.max(best, di(pts[i]) - di(pts[i - 1]));
      const td = x => di(+x.ts) === today;
      return { n: c.n, e: c.e, free, best, ts: mine.filter(x => x.k === 's' && td(x)).length, tr: mine.filter(x => x.k === 'r' && td(x)).length, r: mine.filter(x => x.k === 'r').length };
    });
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    res.status(200).json({ ok: true, cats: list, totalR: ev.filter(x => x.k === 'r').length });
  } catch (e) { res.setHeader('Cache-Control', 's-maxage=15'); res.status(200).json({ ok: false, cats: [], err: e.message }); }
};
