const URL_ = process.env.LC_PROFILE || 'https://lubimyczytac.pl/ksiegozbior/tVeNVmCGBvf';
const UA = 'PulpitDashboard/1.0 (osobisty dashboard właściciela konta, za zgodą Lubimyczytać; odpytywanie co najwyżej raz na 30 min)';
const strip = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ');
const num = s => s == null ? null : parseInt(String(s).replace(/[^\d]/g, ''), 10);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function parseProfile(html, url) {
  const t = strip(html);
  const read = num((t.match(/(\d[\d ]*)\s*Książ\S*\s+na półce\s+przeczytane/i) || t.match(/W sumie przeczytano\s+(\d[\d ]*)\s*książ/i) || [])[1]);
  const lib = num((t.match(/(\d[\d ]*)\s*Książ\S*\s+w biblioteczce/i) || [])[1]);
  const avg = num((t.match(/Średnio w roku przeczytane\s+(\d[\d ]*)\s*książ/i) || [])[1]);
  const a = /dodał(?:a)?\s+książkę\s+(.+?)\s+na półkę\s+Przeczytane/i.exec(t), b = /oceni(?:ł|ła)\s+książkę\s+(.+?)\s+na\s+\d+\s*\/\s*10/i.exec(t);
  const hit = a && b ? (a.index <= b.index ? a : b) : (a || b);
  let last = null;
  if (hit) {
    const title = hit[1].trim(), before = t.slice(Math.max(0, hit.index - 45), hit.index), ds = [...before.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)].pop();
    const lk = html.match(new RegExp('href="(/ksiazka/\\d+/[^"]+)"[^>]*>\\s*' + esc(title.slice(0, 20)), 'i'));
    last = { t: title, d: ds ? ds[3] + '.' + ds[2] + '.' + ds[1] : '', link: lk ? 'https://lubimyczytac.pl' + lk[1] : '' };
  }
  if (read == null && lib == null) throw new Error('nie rozpoznano układu strony');
  return { ok: true, url, read, lib, avg, last };
}

const clean = s => String(s || '').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
function parseShelf(html, url) {
  const t = strip(html);
  const read = num((t.match(/Przeczytane\s*\[\s*(\d[\d ]*)\]/) || t.match(/Przeczytane\s+(\d[\d ]*)\s+Teraz czytam/) || [])[1]);
  const lib = num((t.match(/Książki w biblioteczce\s*\(\s*(\d[\d ]*)\)/) || [])[1]);
  const now = num((t.match(/Teraz czytam\s*\[\s*(\d[\d ]*)\]/) || [])[1]);
  const want = num((t.match(/Chcę przeczytać\s*\[\s*(\d[\d ]*)\]/) || [])[1]);
  if (read == null && lib == null) throw new Error('nie rozpoznano układu strony księgozbioru');
  let last = null;
  const mi = t.indexOf('Książki w biblioteczce'), seg = mi >= 0 ? t.slice(mi) : t;
  const kup = /Kup książkę\s*[„"](.+?)[”"]/.exec(seg);
  if (kup) {
    const title = clean(kup[1]), at = seg.indexOf(title), after = at >= 0 ? seg.slice(at + title.length) : '';
    const am = /^\s*(.+?)\s+(?:Cykl:|\d+,\d\s+z\s+\d+\s+ocen)/.exec(after);
    const k2 = seg.indexOf('Kup książkę', kup.index + 10), rm = /Ocenił(?:a)?\s+na:\s*(\d+)\s*\/\s*10/.exec(seg);
    const hi = html.indexOf('Książki w biblioteczce'), hs = hi >= 0 ? html.slice(hi) : html;
    const lk = hs.match(/(?:https?:\/\/lubimyczytac\.pl)?(\/ksiazka\/\d+\/[a-z0-9-]+)/i), cv = hs.match(/(https:\/\/s\.lubimyczytac\.pl\/upload\/books\/[^"'\s)]+?170x243\.jpg)/i);
    last = { t: title, a: am ? clean(am[1]) : '', r: rm && (k2 < 0 || rm.index < k2) ? +rm[1] : null, link: lk ? 'https://lubimyczytac.pl' + lk[1] : '', cover: cv ? cv[1] : '' };
  }
  return { ok: true, url, read, lib, now, want, last };
}
function parseProfile(html, url) {
  const t = strip(html);
  const read = num((t.match(/(\d[\d ]*)\s*Książ\S*\s+na półce\s+przeczytane/i) || t.match(/W sumie przeczytano\s+(\d[\d ]*)\s*książ/i) || [])[1]);
  const lib = num((t.match(/(\d[\d ]*)\s*Książ\S*\s+w biblioteczce/i) || [])[1]);
  const avg = num((t.match(/Średnio w roku przeczytane\s+(\d[\d ]*)\s*książ/i) || [])[1]);
  const a = /dodał(?:a)?\s+książkę\s+(.+?)\s+na półkę\s+Przeczytane/i.exec(t), b = /oceni(?:ł|ła)\s+książkę\s+(.+?)\s+na\s+\d+\s*\/\s*10/i.exec(t);
  const hit = a && b ? (a.index <= b.index ? a : b) : (a || b);
  let last = null;
  if (hit) {
    const title = hit[1].trim(), before = t.slice(Math.max(0, hit.index - 45), hit.index), ds = [...before.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)].pop();
    const lk = html.match(new RegExp('href="(/ksiazka/\\d+/[^"]+)"[^>]*>\\s*' + esc(title.slice(0, 20)), 'i'));
    last = { t: title, d: ds ? ds[3] + '.' + ds[2] + '.' + ds[1] : '', link: lk ? 'https://lubimyczytac.pl' + lk[1] : '' };
  }
  if (read == null && lib == null) throw new Error('nie rozpoznano układu strony');
  return { ok: true, url, read, lib, avg, last };
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(URL_, { headers: { 'User-Agent': UA, 'Accept-Language': 'pl-PL,pl;q=0.9', Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const html = await r.text();
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=7200');
    res.status(200).json(/\/profil\//.test(URL_) ? parseProfile(html, URL_) : parseShelf(html, URL_));
  } catch (e) { res.setHeader('Cache-Control', 's-maxage=300'); res.status(200).json({ ok: false, err: e.message }); }
};
module.exports.parseShelf = parseShelf;
module.exports.parseProfile = parseProfile;
