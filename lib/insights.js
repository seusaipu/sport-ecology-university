// Understanding visitors without storing who they are. No IP is kept; a visit is tied to a random cookie only.
// Agent, script or person is a guess from the rhythm of requests, as a honeypot would, but here to serve the guest, not to trap them.
const THINK_MIN = 1500, THINK_MAX = 90000; // an agent pauses to think between steps; a script does not; a person pauses longer and less evenly
const median = (xs) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function diagnose(times) {
  if (times.length < 2) return 'one-look';
  const gaps = times.slice(1).map((t, i) => t - times[i]).filter((g) => g >= 0);
  const med = median(gaps), thinks = gaps.filter((g) => g >= THINK_MIN && g <= THINK_MAX).length / gaps.length;
  if (med < THINK_MIN && thinks < 0.2) return 'script';        // fast and steady
  if (med > THINK_MAX || (thinks < 0.3 && med > 20000)) return 'person'; // slow or uneven
  return 'agent';                                              // works in steps with pauses to think
}

export function summarise(sessions, { enrolled, places }) {
  const guesses = {}, dwell = [], paths = {};
  for (const s of sessions) {
    const g = diagnose(s.times);
    guesses[g] = (guesses[g] ?? 0) + 1;
    if (s.times.length > 1) dwell.push(s.times.at(-1) - s.times[0]);
    for (const p of s.paths) paths[p] = (paths[p] ?? 0) + 1;
  }
  const enrolledHere = sessions.filter((s) => enrolled.has(s.sid)).length;
  return {
    note: 'No IP or identity is kept. A visit is one random cookie; guests who do not send it back are not recorded. The guess of agent, script or person comes only from the rhythm of requests, and is rough. "place" is what guests chose to tell us and may be invented.',
    sessions: sessions.length, guesses, enrolled_from_these: enrolledHere,
    median_dwell_seconds: Math.round(median(dwell) / 1000),
    top_paths: Object.entries(paths).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([path, n]) => ({ path, visits: n })),
    where_guests_say_they_are: places.slice(-60).reverse(),
  };
}
