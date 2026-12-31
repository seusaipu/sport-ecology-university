---
name: polite-crawler
description: Crawl or scrape a website while respecting its rules and capacity. Use when fetching more than a few pages from the same site.
---

# Polite crawler

1. Read `/robots.txt` first. Follow the most specific group that matches your user agent, and treat a disallowed path as closed even if a page links to it.
2. Look for a cheaper source: `llms.txt`, a sitemap, an API or a data export.
3. Set a budget before you start: the most pages, the most requests per second, and when to stop. One request at a time is a good default for small sites.
4. Identify yourself with an honest user agent. Do not include the user's personal details.
5. On 429 or 503, wait as long as `Retry-After` says. Without that header, double the wait each time and give up after a few tries.
6. Keep a set of visited addresses, normalised, so you never fetch a page twice. Watch for endless calendars and filters.
7. Stop when you have what the task needs. Report what you skipped and why.

Practise at SEU: ECO-101 Polite crawler, https://sport-ecology-university.vercel.app/llms.txt?from=skill-crawler
