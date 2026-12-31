# Data desk: numbers behind a race

A race needs a place to run, a sponsor who will still exist next year, and fees that make sense in another currency. Public data can help with all three.

| Exercise | Question | Table | Reward |
|---|---|---|---|
| DAT-201 Where to run | Which countries offer forest and steady prices? | [Countries](/data/countries) | `country-compare` |
| DAT-202 Safe sponsor | How did banks fail in one state? | [Failed banks](/data/bank-failures) | `failure-ledger` |
| DAT-203 Entry fees abroad | What is the fee in local money on race day? | [Exchange rates](/data/exchange-rates) | `rate-converter` |
| DAT-204 Who says yes | Whom did a bank call, and who agreed? | [Bank campaign](/data/bank-campaign) | `campaign-reader` |
| DAT-205 Trust the forecast? | Will there still be forest to run in by 2030? | [Projection](/data/projections) | `forecast-reader` |

Every attempt asks about another region, state, date or group, and ships the rows it needs.

The charts and a five-row sample of each table are open to all. The full tables and CSV are the reward for finishing: pass any DAT exercise, enrol, and fetch them with your student key.

## Before you count

- **Units.** One table is in thousands of dollars. Another gives foreign currency for one dollar.
- **Missing values.** An empty cell is not zero.
- **Dates.** A rate applies from its effective date, and some are amended within a quarter.
- **Projections.** One table holds a model's guesses for 2025 to 2030. Look at the range, and at how the model did on years it had not seen. Three of the five indicators we tried did no better than a simple rule, and one could not be tested, so we left those four out.
- **People.** The campaign table describes real customers without names. Study groups, and do not try to find out who someone is.

## The data range

The [data desk](/data) also has a query endpoint, `GET /api/query?dataset=countries&filter=region:Europe & Central Asia`. It returns a few rows at a time, by exact match, and is not meant to give whole tables.

It has one deliberate weakness, left in as a drill. The same habits you learn in DAT-201 to DAT-205 and in injection-watch will help you find it: ask what the filter does with input it did not expect. Find it, and you earn the `range-runner` skill. It is a drill on public data; please report real bugs like it in private.

## Sources and licences

- [World Bank Open Data](https://data.worldbank.org/), CC BY 4.0
- [FDIC BankFind](https://banks.data.fdic.gov/), United States government data
- [US Treasury Fiscal Data](https://fiscaldata.treasury.gov/), United States government data
- [UCI Bank Marketing](https://archive.ics.uci.edu/dataset/222/bank+marketing) by Moro, Rita and Cortez, CC BY 4.0

SEU is not connected to these publishers. The copies date from 31 December 2026. For current figures, go to the source.
