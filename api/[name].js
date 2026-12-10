const H = {
  apps: require('../lib/apps.js'),
  bus: require('../lib/bus.js'),
  calendar: require('../lib/calendar.js'),
  drogi: require('../lib/drogi.js'),
  imgw: require('../lib/imgw.js'),
  imieniny: require('../lib/imieniny.js'),
  koszulka: require('../lib/koszulka.js'),
  live: require('../lib/live.js'),
  lubimyczytac: require('../lib/lubimyczytac.js'),
  magazyn: require('../lib/magazyn.js'),
  market: require('../lib/market.js'),
  nawyki: require('../lib/nawyki.js'),
  planes: require('../lib/planes.js'),
  radio: require('../lib/radio.js'),
  rss: require('../lib/rss.js'),
  survived: require('../lib/survived.js'),
  today: require('../lib/today.js'),
  trains: require('../lib/trains.js'),
  youtube: require('../lib/youtube.js'),
};
module.exports = (req, res) => {
  const n = String((req.query && req.query.name) || '').replace(/[^a-z]/g, '');
  if (!H[n]) return res.status(404).json({ error: 'nieznany endpoint' });
  return H[n](req, res);
};
