// All solvers that work from the brief. The data ones read the CSV files on their own.
import fs from 'node:fs';
import { SOLVE as TRAIL } from './trailhead-solvers.js';

const load = (n) => { const [h, ...r] = fs.readFileSync(new URL(`../content/data/${n}.csv`, import.meta.url), 'utf8').trim().split('\n').map((l) => [...l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map((m) => m[1] ?? m[2])); return r.map((x) => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
export const DATA = {
  'DAT-205': (p) => { const t = load('projections'), at = (c, y) => t.find((x) => x.code === c && x.year === String(y)); return { fields: Object.fromEntries(p.codes.flatMap((c) => { const a = +at(c, 2024).value, b = at(c, 2030); return [[`${c}_change`, Number((b.value - a).toFixed(2))], [`${c}_verdict`, +b.low > a ? 'up' : +b.high < a ? 'down' : 'unclear']]; })) }; },
  'DAT-201': (p) => { const c = load('countries').filter((x) => x.region === p.region && x.inflation_pct && x.protected_land_pct && x.forest_pct && +x.inflation_pct <= p.max_inflation_pct && +x.protected_land_pct >= p.min_protected_land_pct).sort((a, b) => b.forest_pct - a.forest_pct).map((x) => x.code); return { fields: { count: c.length, first: c[0], second: c[1], third: c[2] } }; },
  'DAT-202': (p) => { let big, cost = 0, none = 0, count = 0; for (const x of load('bank-failures')) { const y = parseInt(x.date); if (x.state !== p.state || y < p.from_year || y > p.to_year) continue; count++; if (!big || +x.assets_thousand_usd > +big.assets_thousand_usd) big = x; if (x.estimated_cost_thousand_usd) cost += +x.estimated_cost_thousand_usd; else none++; } return { fields: { count, largest: big.bank, known_cost_thousand_usd: Math.round(cost), no_estimate: none } }; },
  'DAT-203': (p) => { const r = load('exchange-rates'); return { fields: Object.fromEntries(p.currencies.map((k) => { let best; for (const x of r) if (x.country === k.country && x.currency === k.currency && x.effective_date <= p.race_day && (!best || x.effective_date > best.effective_date)) best = x; return [k.id, Number((p.fee_usd * best.units_per_usd).toFixed(2))]; })) }; },
  'DAT-204': (p) => { const g = load('bank-campaign').filter((x) => Object.entries(p.group).every(([k, v]) => x[k] === v)), b = g.map((x) => +x.balance_eur).sort((a, c) => a - c), m = {}; for (const x of g) m[x.month] = (m[x.month] || 0) + 1; const h = b.length / 2; return { fields: { count: g.length, subscribed_pct: Number(((g.filter((x) => x.subscribed === 'yes').length / g.length) * 100).toFixed(1)), median_balance_eur: b.length % 2 ? b[Math.floor(h)] : (b[h - 1] + b[h]) / 2, busiest_month: Object.keys(m).reduce((a, c) => (m[c] > m[a] ? c : a)) } }; },
};
export const CAMPUS = {
  'CMP-201': ({ need: n, free_places_by_hour: f }) => {
    let meeting = 0; while (!(f.rooms[meeting] >= n.rooms)) meeting++;
    let sport = meeting + 1; while (!(f.courts[sport] >= n.courts && f.courts[sport + 1] >= n.courts)) sport++;
    let meal = sport + 2; while (!(f.kitchen[meal] >= n.people)) meal++;
    return { fields: { meeting, sport, meal, fullest_kitchen_hour: Number(Object.entries(f.kitchen).sort((a, b) => a[1] - b[1] || a[0] - b[0])[0][0]) } };
  },
};
export const MAPS = { // reads only the brief
  'MAP-201': ({ symbols }) => ({ ids: symbols.filter((s) => {
    const mm = (k) => s[`${k}_mm`] ?? s[`${k}_m`] / 4, low = (v, min) => v < min - 1e-9;
    return { 515: () => low(s.line_mm, .4) || low(mm('length'), 1), 518: () => low(mm('length'), 3), 521: () => s.fill !== 'black 50 %' || low(mm('gap'), .4), 501: () => low(mm('width'), .35) || !/brown [35]0 %/.test(s.fill), 519: () => low(mm('width'), 1),
      301: () => s.outline !== 'black' || low(s.inside_mm2, .5), 520: () => low(s.boundary_line_mm, .1), 402: () => low(s.area_mm2, 6.25), 532: () => s.steps < 3 || low(mm('width'), .4), 101: () => ![2, 2.5].includes(s.interval_m), 601: () => mm('spacing') !== 30, 703: () => mm('diameter') !== 6 }[s.symbol]();
  }).map((s) => s.id) }),
};
export const SOLVE = { ...MAPS, ...TRAIL, ...DATA, ...CAMPUS };
