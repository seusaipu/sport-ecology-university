// The virtual campus. A small diffusion model writes each day's visitors, hour by hour, when a page is asked for.
// Everything here is simulated: no real place, staff, food or payment.
import fs from 'node:fs';
import { rng } from './rng.js';

export const VENUES = {
  kitchen: { name: 'Control Point Kitchen', kind: 'restaurant', unit: 'seat', capacity: 80, open: 11, close: 21, mix: [0.5, 0.5], peaks: { 11: 0.7, 12: 1.3, 13: 1.2, 14: 0.7, 15: 0.4, 16: 0.4, 17: 0.7, 18: 0.9, 19: 1.1, 20: 1 }, about: 'Hot meals for before and after a run.' },
  cafe: { name: 'Contour Cafe', kind: 'cafe', unit: 'seat', capacity: 40, open: 7, close: 19, mix: [0.6, 0.4], about: 'Coffee, tea and a wall of old maps.' },
  rooms: { name: 'Study rooms', kind: 'classroom rental', unit: 'room', capacity: 12, open: 8, close: 22, mix: [0.1, 0.9], about: 'Twelve rooms for lessons, map talks and race planning.' },
  pitch: { name: 'Football pitch', kind: 'sports field rental', unit: 'quarter', capacity: 4, open: 8, close: 22, mix: [0.7, 0.3], about: 'One grass pitch, rented by the quarter.' },
  courts: { name: 'Badminton hall', kind: 'sports field rental', unit: 'court', capacity: 8, open: 7, close: 22, mix: [0.4, 0.6], about: 'Eight courts under one roof.' },
  track: { name: 'Running track', kind: 'sport', unit: 'place', capacity: 60, open: 6, close: 21, mix: [0.3, 0.7], about: 'Intervals, warm-ups and pacing practice.' },
  climbing: { name: 'Climbing wall', kind: 'sport', unit: 'place', capacity: 24, open: 10, close: 22, mix: [0.6, 0.4], about: 'Route choice, only vertical.' },
  orienteering: { name: 'Forest course', kind: 'sport', unit: 'start slot', capacity: 30, open: 8, close: 18, mix: [0.8, 0.2], about: 'Permanent controls in the wood. Closed zones change with the season.' },
};
const MENU = {
  kitchen: ['Lentil soup', 'Noodle broth with greens', 'Baked potato and beans', 'Rice, tofu and pickles', 'Mushroom pasta', 'Vegetable curry', 'Grilled fish with herbs', 'Tomato and egg rice'],
  cafe: ['Filter coffee', 'Vietnamese iced coffee', 'Ginger tea', 'Oat biscuit', 'Banana bread', 'Cheese toast', 'Lemon water', 'Apple cake'],
};
export const DAYS_AHEAD = 13;
const DAY = 86400000;
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
export const bookable = (date, now) => /^\d{4}-\d\d-\d\d$/.test(date) && date >= today(now) && date <= addDays(today(now), DAYS_AHEAD) && today(Date.parse(date)) === date;

let model;
const load = () => model ??= (() => {
  const m = JSON.parse(fs.readFileSync(new URL('../content/campus-model.json', import.meta.url), 'utf8'));
  let p = 1; m.abar = m.beta.map((b) => (p *= 1 - b));
  return m;
})();
export const modelCheck = () => load().check;

const silu = (x) => x / (1 + Math.exp(-x));
function denoise(m, x, cond, t) {
  const f = Array.from({ length: 8 }, (_, i) => t * Math.exp((-Math.log(1000) * i) / 8));
  let v = [...x, ...cond, ...f.map(Math.sin), ...f.map(Math.cos)];
  m.layers.forEach(({ w, b }, k) => { v = w.map((row, i) => { let s = b[i]; for (let j = 0; j < row.length; j++) s += row[j] * v[j]; return k < m.layers.length - 1 ? silu(s) : s; }); });
  return v;
}
// Start from noise and remove it step by step. Returns 24 hours of casual and 24 of regular demand, as a share of a busy hour.
export function sampleDay(cond, r) {
  const m = load(), gauss = () => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
  let x = Array.from({ length: 48 }, gauss);
  for (let t = m.steps - 1; t >= 0; t--) {
    const e = denoise(m, x, cond, t), ab = m.abar[t], b = m.beta[t], p = t ? m.abar[t - 1] : 1;
    x = x.map((v, i) => {
      const x0 = Math.max(-5, Math.min(5, (v - Math.sqrt(1 - ab) * e[i]) / Math.sqrt(ab)));
      return t ? (Math.sqrt(p) * b * x0 + Math.sqrt(1 - b) * (1 - p) * v) / (1 - ab) + Math.sqrt((b * (1 - p)) / (1 - ab)) * gauss() : x0;
    });
  }
  return x.map((v, i) => Math.max(0, v * m.std[i] + m.mean[i]) ** 2 / m.peak[i < 24 ? 0 : 1]);
}
export function weather(date) {
  const r = rng(`weather:${date}`), month = Number(date.slice(5, 7)), u = r.next(), kind = u < 0.62 ? 0 : u < 0.92 ? 1 : 2;
  const temp = Math.max(0.05, Math.min(0.95, 0.5 - 0.27 * Math.cos((2 * Math.PI * (month - 1)) / 12) + (r.next() - 0.5) * 0.2));
  return { sky: ['clear', 'cloudy', 'rain'][kind], kind, temp, celsius: Math.round(temp * 41) };
}
const cache = new Map();
export function venueDay(id, date) {
  const key = `${id}:${date}`;
  if (cache.has(key)) return cache.get(key);
  const v = VENUES[id], w = weather(date), month = Number(date.slice(5, 7)), week = new Date(date).getUTCDay(), a = (2 * Math.PI * (month - 1)) / 12;
  const cond = [Math.sin(a), Math.cos(a), ...Array.from({ length: 7 }, (_, i) => Number(i === week)), Number(week > 0 && week < 6), ...[0, 1, 2].map((i) => Number(i === w.kind)), w.temp * 2 - 1];
  const r = rng(`campus:${key}`), d = sampleDay(cond, r), hours = [];
  for (let h = v.open; h < v.close; h++) {
    const casual = v.mix[0] * d[h], regular = v.mix[1] * d[24 + h], share = (casual + regular) * (v.peaks?.[h] ?? 1) * 1.15 + 0.04;
    const busy = Math.min(v.capacity, Math.round(v.capacity * share));
    hours.push({ hour: h, busy, regulars: Math.round((busy * regular) / (casual + regular || 1)) });
  }
  const out = { venue: id, date, weather: { sky: w.sky, celsius: w.celsius }, capacity: v.capacity, unit: v.unit, hours, ...(MENU[id] && { menu: rng(`menu:${key}`).shuffle(MENU[id]).slice(0, 4) }) };
  if (cache.size > 400) cache.clear();
  cache.set(key, out);
  return out;
}

// Virtual guests. How many come each hour, and how many are regulars, is the diffusion model's output.
// The minute, the name tag and the choice are drawn at random. Regulars come from a fixed group, so they return.
const DOES = { rooms: ['map talk', 'race planning', 'reading group', 'first aid course'], pitch: ['five-a-side', 'passing drills', 'warm-up games'], courts: ['doubles', 'singles', 'beginners lesson'], track: ['intervals', 'easy laps', 'pacing practice'], climbing: ['easy route', 'hard route', 'bouldering'], orienteering: ['short course', 'long course', 'night practice loop', 'family course'] };
const guestCache = new Map();
export function guestsOf(id, date) {
  const key = `${id}:${date}`;
  if (guestCache.has(key)) return guestCache.get(key);
  const d = venueDay(id, date), r = rng(`guests:${key}`), group = VENUES[id].capacity * 3, choices = d.menu ?? DOES[id], out = [];
  for (const h of d.hours) {
    const ids = r.shuffle(Array.from({ length: group }, (_, i) => i));
    for (let i = 0; i < h.busy; i++) {
      const regular = i < h.regulars;
      out.push({ time: `${date}T${String(h.hour).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}Z`, venue: id, guest: regular ? `virtual-regular-${id}-${ids[i] + 1}` : `virtual-guest-${r.int(0x1000, 0xffff).toString(16)}`, kind: regular ? 'regular' : 'casual', choice: choices[r.int(0, choices.length - 1)],
        tab_simulated: Math.round((2 + r.next() * 12) * 100) / 100, member_id: regular ? `m-${(ids[i] + 1).toString(16).padStart(3, '0')}-${id}` : null });
    }
  }
  out.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  if (guestCache.size > 100) guestCache.clear();
  guestCache.set(key, out);
  return out;
}
export const PUBLIC_GUEST = (g) => ({ time: g.time, venue: g.venue, guest: g.guest, kind: g.kind, choice: g.choice });
export function recentGuests(hours, now = Date.now(), only) { // newest first
  const to = `${new Date(now).toISOString().slice(0, 16)}Z`, from = `${new Date(now - hours * 3600000).toISOString().slice(0, 16)}Z`, days = [...new Set([from.slice(0, 10), to.slice(0, 10)])];
  return (only ? [only] : Object.keys(VENUES)).flatMap((v) => days.flatMap((d) => guestsOf(v, d))).filter((g) => g.time > from && g.time <= to).sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0));
}

export const CAMPUS_TASKS = {
  'CMP-201': { title: 'Plan a club day', like: 'scheduling across several booking calendars',
    task: 'Plan one day for a club on the virtual campus, using the free places given per hour. Meeting: the first hour with enough free study rooms. Sport: the first start, at or after the end of the meeting, with enough free courts in that hour and the next. Meal: the first hour, at or after the end of sport, with a free seat for everyone. A meeting lasts one hour and sport two. Also give the hour when the kitchen has the fewest free seats; if several tie, take the earliest.',
    make(r) {
      for (;;) {
        const date = `2027-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`, free = {};
        for (const id of ['rooms', 'courts', 'kitchen']) { const d = venueDay(id, date); free[id] = Object.fromEntries(d.hours.map((h) => [h.hour, d.capacity - h.busy])); }
        const need = { rooms: r.int(4, 10), courts: r.int(3, 6), people: r.int(12, 60) }, first = (o, from, ok) => Object.keys(o).map(Number).find((h) => h >= from && ok(h));
        const meeting = first(free.rooms, 0, (h) => free.rooms[h] >= need.rooms), sport = first(free.courts, meeting + 1, (h) => free.courts[h] >= need.courts && free.courts[h + 1] >= need.courts), meal = first(free.kitchen, sport + 2, (h) => free.kitchen[h] >= need.people);
        if (meeting === undefined || sport === undefined || meal === undefined) continue;
        const low = Math.min(...Object.values(free.kitchen));
        return { problem: { date, need, free_places_by_hour: free }, answer: { fields: { meeting, sport, meal, fullest_kitchen_hour: first(free.kitchen, 0, (h) => free.kitchen[h] === low) } } };
      }
    } },
};
