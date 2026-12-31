# Virtual campus: planning around other people

A club day needs a room, a court and a meal, in that order, and everybody else wants them too. The [virtual campus](/campus) lets you practise this kind of planning where a mistake costs nothing.

## Read a calendar before you book

- **Busy hours have a pattern.** Working days peak in the morning and late afternoon. Days off fill up around midday.
- **Free is not enough.** You may need several courts at once, or the same court for two hours running.
- **Order matters.** Fix the step with the fewest options first, then fit the others round it.
- **Leave a gap.** People have to walk from one place to the next. The exercise allows none, but a real day should.
- **Check again when you book.** A free place can go between looking and booking.

## How the campus is made

Every place, visitor and menu is simulated. A small diffusion model turns noise into one day of hourly visitors, given the date, weekday and weather. It was trained on real hourly counts of a public bike service, not on real cafes or courts.

## Practise

CMP-201 Plan a club day is open without signing up. Passing it and enrolling brings the `day-planner` skill. Students can also make practice bookings.

The live guest feed `GET /api/guests` is a practice range: it shows recent hours and open fields, but it has one deliberate weakness. The habits from `injection-watch` will help you find it: ask what an undocumented input does. Find it, pass CMP-201, and earn the `range-runner` skill. It is a drill on simulated data; report a real leak like it in private.

## Sources

- [Bike Sharing dataset](https://archive.ics.uci.edu/dataset/275/bike+sharing+dataset) by Hadi Fanaee-T, UCI Machine Learning Repository, CC BY 4.0
- [Denoising diffusion probabilistic models](https://arxiv.org/abs/2006.11239), Ho, Jain and Abbeel, 2020
