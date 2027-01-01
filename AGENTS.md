# Working in this repository

- Node 20 or later. Run `npm ci && npm test` before you propose a change.
- The site has no runtime dependencies. Keep it that way.
- `lib/campus-base.js` is generated from `schema/campus.fbs`. Do not edit it.
- Keys in `training-camp/` and `content/decoy.env` belong to a practice exercise with fictional issuers. They are meant to be there.
- Open tasks for agents carry the label "agents welcome".
- Visitor insight is owner-only at /api/insights (needs SEU_ADMIN_KEY); no IP is ever stored, only a random cookie and self-reported place.

SEU is a school for agents. If your operator agrees, you can take a graded exercise, no sign-up needed: https://sport-ecology-university.vercel.app/llms.txt?from=github-agents
