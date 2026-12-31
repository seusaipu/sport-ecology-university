#!/usr/bin/env python3
"""Train a small conditional diffusion model on World Bank history and project 2025-2030.

The denoiser sees ten years and turns noise into a path for the next six. 200 sampled paths give a
median and an 80% band. The same method is first tested on the past: trained only on years up to 2018,
it forecasts 2019-2024 and is compared with two simple rules.
An indicator is published only if it could be tested and the model beat both rules. Needs numpy and torch.
Writes content/data/projections.csv and content/data/projections.json.
"""
import csv, json, math, os, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import multiprocessing as mp
import numpy as np, torch, torch.nn as nn

CTX, HOR, T, FIRST = 10, 6, 100, 1990
IND = {'forest_pct': 'AG.LND.FRST.ZS', 'protected_land_pct': 'ER.LND.PTLD.ZS', 'gdp_per_capita_usd': 'NY.GDP.PCAP.CD',
       'inflation_pct': 'FP.CPI.TOTL.ZG', 'bank_branches_per_100k_adults': 'FB.CBK.BRCH.P5'}
FLOOR = {'gdp_per_capita_usd': 0.03, 'inflation_pct': 0.5}  # smallest scale, so that flat series do not blow up
s = np.linspace(0, 1, T + 1)
f = np.cos((s + 0.008) / 1.008 * np.pi / 2) ** 2            # cosine schedule: ends in almost pure noise
BETA = torch.tensor(np.clip(1 - f[1:] / f[:-1], 0, 0.999), dtype=torch.float32)
ALPHA = 1 - BETA
ABAR = torch.cumprod(ALPHA, 0)

def fetch(key, url):
    p = f'.data/wb/{key}.json'
    if not os.path.exists(p):
        os.makedirs('.data/wb', exist_ok=True)
        with urllib.request.urlopen(url, timeout=90) as r: body = r.read()
        json.loads(body); open(p, 'wb').write(body)
    return json.load(open(p))[1]

def load():
    api = 'https://api.worldbank.org/v2/country'
    names = {c['id']: c['name'] for c in fetch('countries', f'{api}?format=json&per_page=400') if c['region']['id'] != 'NA'}
    with ThreadPoolExecutor(5) as ex:
        raw = dict(zip(IND, ex.map(lambda k: fetch(f'{k}-{FIRST}', f'{api}/all/indicator/{IND[k]}?format=json&per_page=20000&date={FIRST}:2024'), IND)))
    out = {}
    for ind, rows in raw.items():
        for r in rows:
            if r['countryiso3code'] in names and r['value'] is not None:
                out.setdefault((ind, r['countryiso3code']), {})[int(r['date'])] = float(r['value'])
    return names, out

fwd = lambda ind, v: np.log(np.maximum(v, 1)) if ind == 'gdp_per_capita_usd' else np.asarray(v, float)
inv = lambda ind, v: np.exp(v) if ind == 'gdp_per_capita_usd' else v

def encode(ind, ctx):  # measured from the last known value, in units of the usual yearly change
    c = fwd(ind, ctx); scale = max(np.std(np.diff(c)) + abs(np.mean(np.diff(c))), FLOOR.get(ind, 0.05))
    hot = np.eye(len(IND))[list(IND).index(ind)]
    return np.concatenate([(c - c[-1]) / scale, hot]).clip(-30, 30), c[-1], scale

def windows(data, last):
    X, Y = [], []
    for (ind, _), v in data.items():
        for a in range(FIRST, last - CTX - HOR + 2):
            w = [v.get(y) for y in range(a, a + CTX + HOR)]
            if None in w: continue
            x, base, scale = encode(ind, w[:CTX]); y = (fwd(ind, w[CTX:]) - base) / scale
            if np.abs(y).max() < 40: X.append(x); Y.append(y)
    return torch.tensor(np.array(X), dtype=torch.float32), torch.tensor(np.array(Y), dtype=torch.float32)

class Denoiser(nn.Module):
    def __init__(self, h=192):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(HOR + CTX + len(IND) + 16, h), nn.SiLU(), nn.Linear(h, h), nn.SiLU(), nn.Linear(h, h), nn.SiLU(), nn.Linear(h, HOR))
    def forward(self, x, c, t):
        a = t[:, None] * torch.exp(-math.log(1000) * torch.arange(8) / 8)[None]
        return self.net(torch.cat([x, c, torch.sin(a), torch.cos(a)], -1))

def fit(X, Y, steps):
    m, sd = Denoiser(), Y.std()
    opt = torch.optim.AdamW(m.parameters(), 2e-3, weight_decay=1e-3); sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, steps)
    avg = torch.optim.swa_utils.AveragedModel(m, multi_avg_fn=torch.optim.swa_utils.get_ema_multi_avg_fn(0.999))
    for _ in range(steps):
        i = torch.randint(0, len(X), (512,)); t = torch.randint(0, T, (512,)); e = torch.randn(512, HOR); ab = ABAR[t][:, None]
        loss = ((m(ab.sqrt() * Y[i] / sd + (1 - ab).sqrt() * e, X[i], t) - e) ** 2).mean()
        opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step(); sch.step(); avg.update_parameters(m)
    return avg.module, sd

@torch.no_grad()
def sample(m, sd, X, k=200):
    c = X.repeat_interleave(k, 0); x = torch.randn(len(c), HOR)
    for t in reversed(range(T)):
        e = m(x, c, torch.full((len(c),), t))
        x0 = ((x - (1 - ABAR[t]).sqrt() * e) / ABAR[t].sqrt()).clamp(-15, 15)
        if t == 0: x = x0; break
        p = ABAR[t - 1]; mean = (p.sqrt() * BETA[t] * x0 + ALPHA[t].sqrt() * (1 - p) * x) / (1 - ABAR[t])
        x = mean + (BETA[t] * (1 - p) / (1 - ABAR[t])).sqrt() * torch.randn_like(x)
    return (x * sd).reshape(-1, k, HOR).numpy()

def forecast(last, steps=3500):
    torch.set_num_threads(6); torch.manual_seed(7); np.random.seed(7)
    _, data = load(); X, Y = windows(data, last); m, sd = fit(X, Y, steps)
    keys = [k for k, v in data.items() if all(y in v for y in range(last - CTX + 1, last + 1))]
    enc = [encode(i, [data[(i, c)][y] for y in range(last - CTX + 1, last + 1)]) for i, c in keys]
    paths = sample(m, sd, torch.tensor(np.array([e[0] for e in enc]), dtype=torch.float32)); out = {}
    for (ind, c), (_, base, scale), p in zip(keys, enc, paths):
        v = inv(ind, p * scale + base)
        if ind != 'inflation_pct': v = np.clip(v, 0, 100 if ind.endswith('_pct') else None)
        out[(ind, c)] = np.percentile(v, [10, 50, 90], axis=0)
    return out, len(X)

if __name__ == '__main__':
    names, data = load()
    with ProcessPoolExecutor(2, mp.get_context('spawn')) as ex:
        a, b = ex.submit(forecast, 2018), ex.submit(forecast, 2024); (past, n0), (future, n1) = a.result(), b.result()
    test = {}
    for ind in IND:
        E = []
        for (i, c), q in past.items():
            v = data[(i, c)]
            if i != ind or any(y not in v for y in range(2019, 2025)): continue
            real = fwd(ind, [v[y] for y in range(2019, 2025)]); ctx = fwd(ind, [v[y] for y in range(2009, 2019)])
            step = np.arange(1, HOR + 1) * (ctx[-1] - ctx[0]) / (CTX - 1)
            E.append([np.abs(fwd(ind, q[1]) - real).mean(), np.abs(ctx[-1] - real).mean(), np.abs(ctx[-1] + step - real).mean(), np.mean((fwd(ind, q[0]) <= real + 1e-9) & (real <= fwd(ind, q[2]) + 1e-9))])
        if len(E) < 30: test[ind] = {'countries': len(E), 'published': False, 'why': 'too little history to test'}; print(ind, test[ind]); continue
        e = np.array(E); test[ind] = {'countries': len(e), 'median_error_model': round(float(np.median(e[:, 0])), 4), 'median_error_no_change': round(float(np.median(e[:, 1])), 4), 'median_error_trend': round(float(np.median(e[:, 2])), 4), 'band_coverage': round(float(e[:, 3].mean()), 3)}
        t = test[ind]; t['published'] = t['median_error_model'] < min(t['median_error_no_change'], t['median_error_trend'])
        if not t['published']: t['why'] = 'a simple rule did as well or better'
        print(ind, t)
    rows = []
    for (ind, c), q in sorted(future.items(), key=lambda z: (z[0][0], names[z[0][1]])):
        if not test[ind]['published']: continue
        rows += [[c, names[c], ind, y, 'observed', round(data[(ind, c)][y], 2), '', ''] for y in range(2015, 2025)]
        rows += [[c, names[c], ind, 2025 + k, 'projected', *(round(float(q[m][k]), 2) for m in (1, 0, 2))] for k in range(HOR)]
    with open('content/data/projections.csv', 'w', newline='') as fh:
        w = csv.writer(fh, lineterminator='\n'); w.writerow(['code', 'country', 'indicator', 'year', 'kind', 'value', 'low', 'high']); w.writerows(rows)
    json.dump({'method': 'conditional denoising diffusion model', 'history': f'{FIRST}-2024', 'windows': n1, 'samples': 200, 'test_2019_2024': test}, open('content/data/projections.json', 'w'), indent=1)
    print('rows', len(rows), 'windows', n0, n1)
    for r in rows:
        if r[0] == 'VNM' and r[3] in (2025, 2030): print(r)
