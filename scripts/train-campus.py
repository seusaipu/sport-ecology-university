#!/usr/bin/env python3
"""Train the small diffusion model behind the virtual campus.

It learns whole days of hourly demand (casual and regular visitors) from the UCI Bike Sharing dataset,
conditioned on month, weekday, working day, weather and temperature. The weights go to content/campus-model.json
and are run by lib/campus.js, with no Python and no GPU. Usage: train-campus.py path/to/hour.csv
"""
import csv, json, math, sys
import numpy as np, torch, torch.nn as nn
torch.manual_seed(3); np.random.seed(3); torch.set_num_threads(8)
T, H = 60, 160
days = {}
for r in csv.DictReader(open(sys.argv[1])): days.setdefault(r['dteday'], {})[int(r['hr'])] = r
def cond(month, weekday, working, weather, temp):
    a = 2 * math.pi * (month - 1) / 12
    return [math.sin(a), math.cos(a), *np.eye(7)[weekday], working, *np.eye(3)[weather], temp * 2 - 1]
X, Y, idx = [], [], []
for n, (d, h) in enumerate(sorted(days.items())):
    if len(h) < 22: continue
    r = h[max(h)]; grow = 1.0 if r['yr'] == '1' else 1.6  # the service grew between the two years
    g = lambda k: [math.sqrt(grow * float(h[i][k])) if i in h else 0 for i in range(24)]
    w = min(2, round(np.mean([int(v['weathersit']) for v in h.values()])) - 1)
    X.append(cond(int(r['mnth']), int(r['weekday']), int(r['workingday']), w, np.mean([float(v['temp']) for v in h.values()]))); Y.append(g('casual') + g('registered')); idx.append(n)
X, Y, idx = np.array(X), np.array(Y), np.array(idx)
test = (idx // 7) % 5 == 4  # every fifth week is held back
mu, sd = Y[~test].mean(0), Y[~test].std(0) + 0.3
xt, yt = (torch.tensor(v[~test], dtype=torch.float32) for v in (X, (Y - mu) / sd))
s = np.linspace(0, 1, T + 1); f = np.cos((s + 0.008) / 1.008 * np.pi / 2) ** 2
beta = torch.tensor(np.clip(1 - f[1:] / f[:-1], 0, 0.999), dtype=torch.float32); alpha = 1 - beta; abar = torch.cumprod(alpha, 0)
C = X.shape[1]
net = nn.Sequential(nn.Linear(48 + C + 16, H), nn.SiLU(), nn.Linear(H, H), nn.SiLU(), nn.Linear(H, 48))
freq = torch.exp(-math.log(1000) * torch.arange(8) / 8)
def run(m, x, c, t): a = t[:, None] * freq[None]; return m(torch.cat([x, c, torch.sin(a), torch.cos(a)], -1))
ema = torch.optim.swa_utils.AveragedModel(net, multi_avg_fn=torch.optim.swa_utils.get_ema_multi_avg_fn(0.999))
N = 9000; opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-2); sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, N)
for _ in range(N):
    i = torch.randint(0, len(xt), (256,)); t = torch.randint(0, T, (256,)); e = torch.randn(256, 48); ab = abar[t][:, None]
    loss = ((run(net, ab.sqrt() * yt[i] + (1 - ab).sqrt() * e, xt[i], t) - e) ** 2).mean()
    opt.zero_grad(); loss.backward(); opt.step(); sch.step(); ema.update_parameters(net)
m = ema.module
@torch.no_grad()
def sample(c):
    c = torch.tensor(c, dtype=torch.float32); x = torch.randn(len(c), 48)
    for t in reversed(range(T)):
        e = run(m, x, c, torch.full((len(c),), t)); x0 = ((x - (1 - abar[t]).sqrt() * e) / abar[t].sqrt()).clamp(-5, 5)
        if t == 0: return np.maximum(x0.numpy() * sd + mu, 0) ** 2
        p = abar[t - 1]; x = (p.sqrt() * beta[t] * x0 + alpha[t].sqrt() * (1 - p) * x) / (1 - abar[t]) + (beta[t] * (1 - p) / (1 - abar[t])).sqrt() * torch.randn_like(x)
real, fake = Y[test] ** 2, sample(X[test]); work = X[test][:, 9] == 1
R = lambda a, b: float(np.corrcoef(a, b)[0, 1])
tot = lambda a: a.sum(1)
check = {'held_back_days': int(test.sum()), 'hourly_shape_correlation_working_days': round(R(real[work].mean(0), fake[work].mean(0)), 3), 'hourly_shape_correlation_days_off': round(R(real[~work].mean(0), fake[~work].mean(0)), 3),
         'daily_total_correlation': round(R(tot(real), tot(fake)), 3), 'mean_daily_total_real': round(float(tot(real).mean())), 'mean_daily_total_model': round(float(tot(fake).mean())), 'day_to_day_spread_real': round(float(tot(real).std())), 'day_to_day_spread_model': round(float(tot(fake).std()))}
print(check)
q = lambda a, n=4: np.round(np.asarray(a, dtype=float), n).tolist()
peak = lambda a: q(np.percentile(a, 98, axis=0).max(), 1)
json.dump({'about': 'Denoising diffusion model of hourly visitor demand, trained by scripts/train-campus.py', 'data': 'Fanaee-T, Bike Sharing, UCI Machine Learning Repository, CC BY 4.0, doi.org/10.24432/C5W894', 'check': check, 'steps': T, 'beta': q(beta, 6), 'mean': q(mu), 'std': q(sd),
           'peak': [peak(Y[:, :24] ** 2), peak(Y[:, 24:] ** 2)], 'layers': [{'w': q(l.weight.detach(), 3), 'b': q(l.bias.detach(), 3)} for l in m if isinstance(l, nn.Linear)]}, open('content/campus-model.json', 'w'), separators=(',', ':'))
