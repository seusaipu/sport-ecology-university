// Public datasets copied from their original publishers, and exercises that use them.
import fs from 'node:fs';

export const DATASETS = {
  projections: { title: 'Forest to 2030: a model projection', topic: 'projection', publisher: 'SEU, from World Bank data', source: 'https://data.worldbank.org/indicator/AG.LND.FRST.ZS', licence: 'CC BY 4.0', exercise: 'DAT-205', projection: true,
    about: 'Forest as a share of land: observed for 2015 to 2024, projected for 2025 to 2030. The projected rows are the output of a small diffusion model, not official figures. Low and high mark the range that holds 80% of the sampled paths.', changes: 'Projected rows added by SEU.' },
  countries: { title: 'Countries: money and nature', topic: 'finance', publisher: 'World Bank, World Development Indicators', source: 'https://data.worldbank.org/', licence: 'CC BY 4.0', exercise: 'DAT-201',
    about: 'Forest, protected land, income, inflation, bank branches and population for 217 economies. Each value is the latest one available from 2015 to 2024, with its year.', changes: 'Six indicators joined into one table. Values rounded to two decimals.' },
  'bank-failures': { title: 'Failed banks in the United States', topic: 'bank', publisher: 'Federal Deposit Insurance Corporation (FDIC)', source: 'https://banks.data.fdic.gov/', licence: 'United States government data', exercise: 'DAT-202',
    about: 'Bank failures and assistance transactions since 2000, with assets and the estimated cost to the insurance fund, in thousands of US dollars.', changes: 'Dates rewritten as year-month-day. Empty cost means that no estimate is given.' },
  'exchange-rates': { title: 'Government exchange rates', topic: 'gov', publisher: 'US Department of the Treasury, Fiscal Data', source: 'https://fiscaldata.treasury.gov/datasets/treasury-reporting-rates-exchange/', licence: 'United States government data', exercise: 'DAT-203',
    about: 'Units of foreign currency for one US dollar, as used in US government reports, from 2023. A rate applies from its effective date. Some currencies are amended within a quarter.', changes: 'None, apart from column names and order.' },
  'bank-campaign': { title: 'A bank calls its customers', topic: 'bank', publisher: 'Moro, Rita and Cortez, Bank Marketing, UCI Machine Learning Repository, doi.org/10.24432/C5K306', source: 'https://archive.ics.uci.edu/dataset/222/bank+marketing', licence: 'CC BY 4.0', exercise: 'DAT-204',
    about: 'Phone campaign of a Portuguese bank, 4,521 calls, with the answer to an offer of a term deposit. Published for research, without names or contact details.', changes: 'An id column added and four columns renamed.' },
};
export const PAGE = 50;

const cache = {};
export const rawCsv = (name) => fs.readFileSync(new URL(`../content/data/${name}.csv`, import.meta.url), 'utf8');
export function table(name) {
  return cache[name] ??= (() => {
    const rows = []; let row = [], cell = '', quoted = false;
    for (const ch of rawCsv(name)) {
      if (quoted) { if (ch === '"') quoted = false; else cell += ch; } else if (ch === '"') { quoted = true; if (cell) cell += '"'; } else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { rows.push([...row, cell]); row = []; cell = ''; } else cell += ch;
    }
    const [head, ...body] = rows;
    return { head, rows: body, items: body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))) };
  })();
}

const pick = (r, xs) => xs[r.int(0, xs.length - 1)];
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const from = (name, rest) => ({ dataset: name, csv: `/data/${name}.csv`, pages: `/data/${name}`, ...rest });

export const DATA_TASKS = {
  'DAT-205': { title: 'Trust the forecast?', like: 'reading a forecast with its uncertainty',
    task: 'The club plans races up to 2030 and looks at projected forest cover. For each country code give the change in percentage points from the observed 2024 value to the projected 2030 value, with two decimals, and a verdict: "up" if the whole 2030 range lies above the 2024 value, "down" if it lies below, otherwise "unclear".',
    make(r) {
      const by = {};
      table('projections').items.forEach((x) => { (by[x.code] ??= {})[x.year] = x; });
      const codes = r.shuffle(Object.keys(by)).slice(0, 5), fields = {};
      for (const c of codes) {
        const now = Number(by[c][2024].value), then = by[c][2030];
        fields[`${c}_change`] = Math.round((Number(then.value) - now) * 100) / 100;
        fields[`${c}_verdict`] = Number(then.low) > now ? 'up' : Number(then.high) < now ? 'down' : 'unclear';
      }
      return { problem: from('projections', { codes }), answer: { fields, tolerance: 0.011 } };
    } },
  'DAT-201': { title: 'Where to run', like: 'comparing countries on economic data',
    task: 'A club wants a new race country with plenty of forest and steady prices. In the named region, keep countries whose inflation is at or below the limit and whose protected land is at or above the limit. Skip countries with either value missing. Give how many remain, and the codes of the three with the highest forest share, in order.',
    make(r) {
      for (;;) {
        const all = table('countries').items, region = pick(r, [...new Set(all.map((x) => x.region))]), inf = r.int(2, 8), land = r.int(5, 20);
        const ok = all.filter((x) => x.region === region && x.inflation_pct !== '' && x.protected_land_pct !== '' && x.forest_pct !== '' && Number(x.inflation_pct) <= inf && Number(x.protected_land_pct) >= land).sort((a, b) => b.forest_pct - a.forest_pct);
        if (ok.length < 4 || new Set(ok.slice(0, 4).map((x) => x.forest_pct)).size < 4) continue;
        return { problem: from('countries', { region, max_inflation_pct: inf, min_protected_land_pct: land }), answer: { fields: { count: ok.length, first: ok[0].code, second: ok[1].code, third: ok[2].code } } };
      }
    } },
  'DAT-202': { title: 'Safe sponsor', like: 'auditing bank records',
    task: 'Before signing a bank as sponsor, the club studies past failures. For the state and years given, both years included, count the entries, name the state\'s largest by assets as written in the data, add up the known costs in thousands of dollars, and count the entries with no cost estimate.',
    make(r) {
      for (;;) {
        const all = table('bank-failures').items, state = pick(r, ['GA', 'FL', 'IL', 'CA', 'MN', 'WA', 'TX', 'MO', 'AZ', 'NV', 'PA', 'WI', 'KS', 'TN']), a = r.int(2000, 2012), b = a + r.int(4, 14);
        const ok = all.filter((x) => x.state === state && Number(x.date.slice(0, 4)) >= a && Number(x.date.slice(0, 4)) <= b).sort((x, y) => y.assets_thousand_usd - x.assets_thousand_usd);
        if (ok.length < 4 || ok[0].assets_thousand_usd === ok[1].assets_thousand_usd) continue;
        return { problem: from('bank-failures', { state, from_year: a, to_year: b }), answer: { fields: { count: ok.length, largest: ok[0].bank, known_cost_thousand_usd: Math.round(ok.reduce((s, x) => s + Number(x.estimated_cost_thousand_usd || 0), 0)), no_estimate: ok.filter((x) => x.estimated_cost_thousand_usd === '').length } } };
      }
    } },
  'DAT-203': { title: 'Entry fees abroad', like: 'converting money with official rates',
    task: 'Convert the entry fee from US dollars into each currency. Use the rate with the latest effective date on or before race day. Round to two decimals.',
    make(r) {
      const all = table('exchange-rates').items, day = `202${r.int(4, 6)}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`, fee = r.int(20, 90), fields = {}, asked = [];
      const names = r.shuffle([...new Set(all.map((x) => `${x.country}|${x.currency}`))]);
      for (const n of names) {
        const [country, currency] = n.split('|'), past = all.filter((x) => x.country === country && x.currency === currency && x.effective_date <= day);
        const last = past.at(-1), same = past.filter((x) => x.effective_date === last?.effective_date);
        if (!last || same.length > 1 || Number(last.units_per_usd) <= 0) continue;
        asked.push({ id: `k${asked.length + 1}`, country, currency }); fields[`k${asked.length}`] = Math.round(fee * Number(last.units_per_usd) * 100) / 100;
        if (asked.length === 6) break;
      }
      return { problem: from('exchange-rates', { fee_usd: fee, race_day: day, currencies: asked }), answer: { fields, tolerance: 0.011 } };
    } },
  'DAT-204': { title: 'Who says yes', like: 'reading a marketing dataset',
    task: 'The club plans to phone old members and studies how a bank did it. For the group given, count the calls, give the share that subscribed in percent with one decimal, the median balance in euros, and the month with the most calls.',
    make(r) {
      for (;;) {
        const all = table('bank-campaign').items, job = pick(r, [...new Set(all.map((x) => x.job))]), marital = pick(r, ['single', 'married', 'divorced']), housing = pick(r, ['yes', 'no']);
        const ok = all.filter((x) => x.job === job && x.marital === marital && x.housing === housing), months = {};
        ok.forEach((x) => { months[x.month] = (months[x.month] ?? 0) + 1; });
        const top = Object.entries(months).sort((a, b) => b[1] - a[1]);
        if (ok.length < 30 || top[0][1] === top[1]?.[1]) continue;
        return { problem: from('bank-campaign', { group: { job, marital, housing } }), answer: { fields: { count: ok.length, subscribed_pct: Math.round((1000 * ok.filter((x) => x.subscribed === 'yes').length) / ok.length) / 10, median_balance_eur: median(ok.map((x) => Number(x.balance_eur))), busiest_month: top[0][0] }, tolerance: 0.051 } };
      }
    } },
};
