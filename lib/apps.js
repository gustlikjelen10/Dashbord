const get = async (u, h) => { const r = await fetch(u, { headers: h || {}, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const NX = { A: 'B', B: 'C', C: 'A' };
const r1 = x => Math.round(x * 10) / 10;
module.exports = async (req, res) => {
  const out = {};
  try {
    const D = await get('https://silownia-v1.vercel.app/api/data', process.env.GYM_PIN ? { 'x-pin': process.env.GYM_PIN } : {});
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(new Date());
    const n = Object.assign({ tempo: 0.5, act: 1.45, yr: 1986 }, D.n || {}), meals = (n.meals || {})[today] || [];
    const s = meals.reduce((o, x) => ({ k: o.k + (+x.k || 0), p: o.p + (+x.p || 0), c: o.c + (+x.c || 0), f: o.f + (+x.f || 0) }), { k: 0, p: 0, c: 0, f: 0 });
    const w = (D.w || []).slice(-1)[0];
    let t = null;
    if (w && D.h) {
      const age = new Date().getFullYear() - n.yr, bmr = 10 * w.kg + 6.25 * D.h - 5 * age + 5, kcal = Math.round(bmr * n.act - n.tempo * 1100);
      const ref = (D.g && D.g.kg) || w.kg, p = Math.round(2 * ref), f = Math.round(0.25 * kcal / 9), c = Math.max(0, Math.round((kcal - 4 * p - 9 * f) / 4));
      t = { kcal, p, c, f };
    }
    const days = [...new Set((D.s || []).map(x => x.d))].sort(), last = days[days.length - 1];
    const lp = last && [...D.s].reverse().find(x => x.d === last).p;
    const dt = new Date(today + 'T12:00:00Z'); dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7));
    const ws = dt.toISOString().slice(0, 10);
    out.gym = { last: last ? { d: last, p: lp } : null, next: NX[lp] || 'A', week: days.filter(d => d >= ws && d <= today).length, month: days.filter(d => d.startsWith(today.slice(0, 7))).length, total: days.length };
    out.food = { k: Math.round(s.k), p: r1(s.p), c: r1(s.c), f: r1(s.f), n: meals.length, t };
  } catch (e) { out.food = { err: String(e.message) }; out.gym = { err: String(e.message) }; }
  try { out.beer = (await get('https://piwko-eight.vercel.app/api/ranking')).map(u => ({ n: u.name, c: u.count, w: u.week, m: u.month })); } catch (e) { out.beer = []; }
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
  res.status(200).json(out);
};
