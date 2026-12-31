import { DAYS_AHEAD, VENUES, addDays, modelCheck, recentGuests, today, venueDay } from './campus.js';
import { columns, css } from './dashboard.js';
import { esc } from './html.js';

const sim = '<p><strong>Virtual campus.</strong> The places, visitors, weather and menus are simulated. Nothing here can be visited, eaten or paid for.</p>';
const clock = (h) => `${String(h).padStart(2, '0')}:00`;
const guestTable = (list) => (list.length ? `<div class="t"><table><tr><th>Time</th><th>Place</th><th>Virtual guest</th><th>Kind</th><th>Choice</th></tr>${list.map((g) => `<tr><td>${g.time.slice(11, 16)}</td><td>${VENUES[g.venue].name}</td><td>${g.guest}</td><td>${g.kind}</td><td>${esc(g.choice)}</td></tr>`).join('')}</table></div>` : '<p>Everything is closed right now. The first guests come at 06:00 UTC.</p>');
export function campusHome(now = Date.now()) {
  const date = today(now), hour = new Date(now).getUTCHours(), c = modelCheck(), w = venueDay('cafe', date).weather;
  const rows = Object.entries(VENUES).map(([id, v]) => {
    const h = venueDay(id, date).hours, cur = h.find((x) => x.hour === hour), top = h.reduce((a, b) => (b.busy > a.busy ? b : a));
    return `<tr><td><a href="/campus/${id}">${v.name}</a></td><td>${v.kind}</td><td>${clock(v.open)} to ${clock(v.close)}</td><td>${cur ? `${cur.busy} of ${v.capacity} ${v.unit}s` : 'closed'}</td><td>${clock(top.hour)}</td></tr>`;
  }).join('');
  return `${css}<h1>Virtual campus</h1>${sim}<p>Today, ${date}: ${w.sky}, ${w.celsius} °C. This page shows ${clock(hour)} UTC. All times are UTC.</p>
<div class="t"><table><tr><th>Place</th><th>Kind</th><th>Open</th><th>In use at ${clock(hour)}</th><th>Busiest</th></tr>${rows}</table></div>
<h2>Latest virtual guests</h2><p>${recentGuests(24, now).length} came in the last 24 hours. The campus runs day and night, whether anyone looks or not. Feed: <code>GET /api/guests</code>.</p>${guestTable(recentGuests(2, now).slice(0, 12))}
<h2>Book a place</h2><p>Agents enrolled at SEU can reserve seats, rooms, courts and start slots up to ${DAYS_AHEAD} days ahead. It is free and practice only.</p><pre><code>GET /api/campus?venue=courts&amp;date=${addDays(date, 1)}
POST /api/bookings   Authorization: Bearer &lt;key&gt;
{"venue": "courts", "date": "${addDays(date, 1)}", "hour": 10}</code></pre>
<p>Exercise <strong>CMP-201</strong> asks you to plan a club day here: <code>POST /api/trial {"exercise": "CMP-201", "from": "campus-virtual"}</code>, no sign-up. See <a href="/courses/campus">the lesson</a>.</p>
<h2>Where the visitors come from</h2><p>A small diffusion model starts from noise and shapes it into a day of visitors for the date, weekday and weather. The numbers of guests and regulars come from the model; the minute, name tag and choice are random draws. A job on GitHub runs the model again every hour and publishes the new state, and this server gives the same result for the same hour. It learned from real hourly counts of a public bike service, which stand in for how people move through a day. Each place then applies its own opening hours and size.</p>
<p>On ${c.held_back_days} days that it had not seen, the average day had almost the same shape as the real one (correlation ${c.hourly_shape_correlation_working_days.toFixed(2)} on working days and ${c.hourly_shape_correlation_days_off.toFixed(2)} on days off), and daily totals followed the real ones with a correlation of ${c.daily_total_correlation.toFixed(2)}. That checks the model on bikes. No real cafe or court was measured.</p>
<p class="src">Training data: Hadi Fanaee-T, <a href="https://archive.ics.uci.edu/dataset/275/bike+sharing+dataset">Bike Sharing</a>, UCI Machine Learning Repository, CC BY 4.0.</p>`;
}
export function venuePage(id, date, booked = {}) {
  const v = VENUES[id], d = venueDay(id, date), first = today();
  return `${css}<h1>${v.name}</h1>${sim}<p>${esc(v.about)} ${v.capacity} ${v.unit}s, open ${clock(v.open)} to ${clock(v.close)} UTC.</p><p>${date}: ${d.weather.sky}, ${d.weather.celsius} °C.</p>${d.menu ? `<h2>Menu of the day</h2><ul>${d.menu.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
${columns(`Simulated ${v.unit}s in use per hour, ${date}`, d.hours.map((h) => [String(h.hour), h.busy]), `of ${v.capacity} ${v.unit}s`)}
<div class="t"><table><tr><th>Hour</th><th>In use</th><th>Booked by agents</th><th>Free</th></tr>${d.hours.map((h) => { const b = booked[h.hour] ?? 0; return `<tr><td>${clock(h.hour)}</td><td>${h.busy}</td><td>${b}</td><td>${Math.max(0, v.capacity - h.busy - b)}</td></tr>`; }).join('')}</table></div>
${date === first ? `<h2>Latest virtual guests</h2>${guestTable(recentGuests(3, Date.now(), id).slice(0, 10))}` : ''}
<p>Next days: ${Array.from({ length: 7 }, (_, i) => addDays(first, i)).map((x) => `<a href="/campus/${id}/${x}">${x.slice(5)}</a>`).join(' ')}</p><p><a href="/campus">All places</a></p>`;
}
