const LAT = 51.405, LON = 19.703, RADIUS = 55;

// Aktualne oficjalne adresy XML GDDKiA z listą utrudnień na drogach krajowych
const URLS = [
  'https://www.archiwum.gddkia.gov.pl/dane/zima_html/utrdane.xml',
  'https://archiwum.gddkia.gov.pl/dane/zima_html/utrdane.xml',
  'https://drogi.gddkia.gov.pl/dane/utrudnienia.xml'
];

const POZ = {
  I02: 'blokada drogi', I04: 'inne zdarzenie', I05: 'rajd', I06: 'pielgrzymka',
  I07: 'zawody sportowe', I08: 'demonstracja', I09: 'uroczystość', I10: 'przejazd ważnej osobistości',
  I11: 'przejazd pojazdu nienormatywnego', I12: 'zwiększone natężenie ruchu', I13: 'protest',
  K00: 'katastrofa budowlana', K01: 'katastrofa ekologiczna', K02: 'pożar', K03: 'katastrofa',
  K04: 'powódź', U27: 'remont mostu', U33: 'roboty drogowe', U42: 'prace na drodze', R14: 'awaria pojazdu'
};

const SK = {
  S02: 'przerwa w ruchu', S05: 'droga zablokowana', S06: 'ruch wahadłowy',
  S07: 'zablokowany pas', S08: 'zablokowana część pasa', S09: 'zablokowane pobocze',
  J02: 'przerwa w ruchu', J03: 'kieruje policja', J05: 'zator drogowy'
};

const TYP = { U: 'roboty', W: 'wypadek', I: 'zdarzenie', K: 'katastrofa' };

const rad = x => x * Math.PI / 180;
const dist = (la, lo) => {
  const a = rad(la - LAT) / 2, b = rad(lo - LON) / 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.sin(a) ** 2 + Math.cos(rad(LAT)) * Math.cos(rad(la)) * Math.sin(b) ** 2));
};

// Pobieranie wartości pojedynczego tagu XML (obsługa atrybutów i CDATA)
const tag = (b, t) => {
  const m = b.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i'));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
};

function parse(xml) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }), out = [];
  // Dopasowanie zarówno <utr> jak i <utrudnienie> w zależności od wersji schematu GDDKiA
  const items = xml.match(/<(?:utr|utrudnienie)(?:\s[^>]*)?>[\s\S]*?<\/(?:utr|utrudnienie)>/gi) || [];

  items.forEach(b => {
    const la = parseFloat((tag(b, 'geo_lat') || tag(b, 'lat')).replace(',', '.'));
    const lo = parseFloat((tag(b, 'geo_long') || tag(b, 'lon') || tag(b, 'lng')).replace(',', '.'));
    if (isNaN(la) || isNaN(lo)) return;

    const d = dist(la, lo);
    if (d > RADIUS) return;

    const to = (tag(b, 'data_likwidacji') || tag(b, 'koniec')).slice(0, 10);
    if (to && to < today) return;

    const poz = tag(b, 'poz'), sk = tag(b, 'skutki'), typ = tag(b, 'typ'), flags = [];
    if (tag(b, 'droga_zamknieta') === 'true') flags.push('droga zamknięta');
    if (tag(b, 'ruch_wahadlowy') === 'true') flags.push('ruch wahadłowy');
    if (tag(b, 'sygnalizacja_swietlna') === 'true') flags.push('sygnalizacja świetlna');
    if (tag(b, 'ruch_2_kierunkowy') === 'true') flags.push('ruch dwukierunkowy');
    if (tag(b, 'awaria_mostu') === 'true') flags.push('awaria mostu');

    const v = tag(b, 'ogr_predkosc');
    if (v) flags.push('ogr. ' + v + ' km/h');
    if (SK[sk]) flags.push(SK[sk]);

    const w = tag(b, 'pn_pt');
    if (w && w !== '00:00') flags.push('oczekiwanie ok. ' + w);

    out.push({
      ty: typ || 'I',
      w: poz.startsWith('R') ? 'wypadek' : (POZ[poz] || TYP[typ] || tag(b, 'rodzaj') || 'utrudnienie'),
      r: tag(b, 'nr_drogi') || tag(b, 'droga'),
      s: tag(b, 'nazwa_odcinka') || tag(b, 'odcinek'),
      km: tag(b, 'km'),
      d: Math.round(d * 10) / 10,
      to,
      f: flags,
      o: (tag(b, 'objazd') || '').slice(0, 90)
    });
  });

  return out.sort((a, b) => ({ W: 0, K: 0, I: 1, U: 2 }[a.ty] - { W: 0, K: 0, I: 1, U: 2 }[b.ty] || a.d - b.d));
}

module.exports = async (req, res) => {
  try {
    // Równoległe odpytanie wszystkich źródeł (wygrywa najszybsze poprawne)
    const xml = await Promise.any(URLS.map(async u => {
      const r = await fetch(u, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/xml, text/xml, */*'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(8500)
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = await r.text();
      if (!/<utrudnienia|<utr>|<utrudnienie>/i.test(text)) {
        throw new Error('nieoczekiwany format pliku');
      }
      return text;
    }));

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
    return res.status(200).json({ ok: true, items: parse(xml).slice(0, 12), radius: RADIUS });
  } catch (e) {
    const err = (e.errors && e.errors.map(x => x.message).join(' / ')) || e.message;
    res.setHeader('Cache-Control', 's-maxage=60');
    return res.status(200).json({ ok: false, items: [], err });
  }
};

module.exports.parse = parse;
