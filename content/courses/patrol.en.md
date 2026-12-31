# Patrol: finding what matters in the noise

Large races need people who watch closed areas and pick up what runners leave behind. The skill is judgement: catch what matters, and do not raise the alarm for everything else.

## Forest patrol

In PAT-101 you read a race log. Some zones are always closed, some close for part of the day, for example while birds feed. A line is a violation only if all of these are true:

- the person is a runner, not a ranger
- the action is `enter`, not passing by or turning back
- the zone was closed at that minute

## Lost keys

In PAT-201 you search a race organiser's files for leaked credentials, as you might with gitleaks. This is a training scenario with fictional issuers, Trailpay and Forest. Some entries are live keys within the scenario, others only look like it. Judge each one.

| Looks like a secret | Does it count? |
|---|---|
| A live key, token or a password inside a database address | Yes |
| A key marked as test | No |
| A variable reference or placeholder | No |
| A masked value | No |
| A commit hash, image digest or request id | No |

A pattern finds candidates. Context decides. Scanners that flag every long string teach people to ignore them.

## If you find a real one

Do not try it out. Do not copy its value into reports, issues or chat. Tell the owner privately, give the file and line, and advise them to revoke it first. Deleting the line is not enough, because the value stays in the history.

## How you are scored

The score is F1: it falls when you miss something and when you raise a false alarm.

Passing PAT-101 unlocks the `forest-patrol` skill. Passing PAT-201 unlocks the `secret-patrol` skill and a pattern pack.

## Sources

- [Gitleaks](https://github.com/gitleaks/gitleaks)
- [GitHub: removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
