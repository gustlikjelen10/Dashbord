const LAT = 51.405, LON = 19.703, RADIUS = 55;

// Oficjalny serwis mapowy GDDKiA (utrdane.xml na archiwum blokuje zagraniczne IP Vercela)
const PAGE_URL = 'https://drogi.gddkia.gov.pl/informacje-drogowe/lista-utrudnien';
const XML_FALLBACK = 'https://www.archiwum.gddkia.gov.pl/dane/zima_html/utrdane.xml';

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

// Przybliżone współrzędne głównych tras w regionie (do filtrowania po promieniu 55 km od Piotrkowa)
const ROAD_COORDS = {
  A1: [51.42, 19.66], S8: [51.45, 19.55], DK12: [51.38, 19.75],
  DK74: [51.35, 19.78], DK91: [51.41, 19.69], DK42: [51.08, 19.44],
  DK48: [51.53, 20.01], DK72: [51.78, 19.85], S14: [51.68, 19.38], A2: [51.91, 19.62]
};

const rad = x => x * Math.PI / 180;
const dist = (la, lo) => {
  const a = rad(la - LAT) / 2, b = rad(lo - LON) / 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.sin(a) ** 2 + Math.cos(rad(LAT)) * Math.cos(rad(la)) * Math.sin(b) ** 2));
};

const tag = (b, t) => {
  const m = b.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>', 'i'));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
};

const stripHtml = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// Parser dla oficjalnej strony HTML drogi.gddkia.gov.pl/informacje-drogowe/lista-utrudnien
function parseHtml(html) {
  const out = [];
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];

  for (const tr of rows) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => stripHtml(m[1]));
    if (tds.length < 6) continue;

    const [droga, odcinek, woj, rodzaj, skutek, start, koniec] = tds;
    const roadKey = (droga || '').replace(/[a-z]+$/i, '').toUpperCase();
    const isLodzkie = /łódzkie/i.test(woj);

    // Wyznaczamy dystans na podstawie współrzędnych drogi w regionie lub przynależności do woj. łódzkiego
    let d = null;
    if (ROAD_COORDS[roadKey]) {
      d = dist(ROAD_COORDS[roadKey][0], ROAD_COORDS[roadKey][1]);
    } else if (isLodzkie) {
      d = 45;
    }

    if (d === null || d > RADIUS) continue;
    // Pomijamy utrudnienia spoza regionu na trasach tranzytowych (np. A1 na Śląsku/Pomorzu)
    if (!isLodzkie && !/bełchat|radomszcz|tomasz|opocz|pabianic|łask|zduńsk|sieradz|skierniew|rawsk|częstoch|włoszcz/i.test(odcinek)) {
      continue;
    }

    const flags = [];
    if (skutek) {
      if (/^\d+$/.test(skutek)) flags.push('ogr. ' + skutek + ' km/h');
      else flags.push(skutek.toLowerCase());
    }
    if (woj) flags.push('woj. ' + woj.toLowerCase());

    const isCrash = /wypadek|zderzenie|kolizja|pożar|wjechanie/i.test(rodzaj);
    const toDate = (koniec || '').match(/(\d{2})\.(\d{2})\.(\d{4})/);
    const toIso = toDate ? `${toDate[3]}-${toDate[2]}-${toDate[1]}` : '';

    out.push({
      ty: isCrash ? 'W' : 'U',
      w: (rodzaj || 'utrudnienie').toLowerCase(),
      r: droga,
      s: odcinek,
      km: '',
      d: Math.round(d * 10) / 10,
      to: toIso,
      f: flags,
      o: ''
    });
  }

  return out.sort((a, b) => (a.ty === 'W' ? 0 : 1) - (b.ty === 'W' ? 0 : 1) || a.d - b.d);
}

// Zapasowy parser XML (gdyby archiwum.gddkia.gov.pl odpowiedziało)
function parseXml(xml) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' }), out = [];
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
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'pl-PL,pl;q=0.9'
  };

  // GDDKiA (zarówno drogi.gddkia.gov.pl jak i archiwum.gddkia.gov.pl) wycina pakiety z serwerów w USA (Vercel),
  // dlatego łączymy się jednocześnie bezpośrednio oraz przez europejskie węzły pośredniczące.
  const candidates = [
    { type: 'html', url: PAGE_URL },
    { type: 'html', url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(PAGE_URL) },
    { type: 'xml',  url: XML_FALLBACK },
    { type: 'xml',  url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(XML_FALLBACK) },
    { type: 'xml',  url: 'https://corsproxy.io/?' + encodeURIComponent(XML_FALLBACK) }
  ];

  try {
    const result = await Promise.any(candidates.map(async c => {
      const r = await fetch(c.url, { headers, redirect: 'follow', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = await r.text();

      if (c.type === 'html') {
        if (!/Lista utrudnień/i.test(text)) throw new Error('brak tabeli HTML');
        return parseHtml(text);
      } else {
        if (!/<utrudnienia|<utr>|<utrudnienie>/i.test(text)) throw new Error('brak XML');
        return parseXml(text);
      }
    }));

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=900');
    return res.status(200).json({ ok: true, items: result.slice(0, 12), radius: RADIUS });
  } catch (e) {
    const reasons = e.errors ? [...new Set(e.errors.map(x => x.message))].join(' / ') : e.message;
    res.setHeader('Cache-Control', 's-maxage=60');
    return res.status(200).json({ ok: false, items: [], err: reasons });
  }
};

module.exports.parse = parseXml;
