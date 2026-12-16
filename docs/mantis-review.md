# Dinner and a Show · Fly competition review

**Gus closed much of the gap in catches, and Gandalf still won most of the daily contests.** The pair caught 157 flies between them over 24 habitat cycles, up from 153. The difference between them narrowed from 25 catches to seven. I would keep the current fly supply and leave both tongue mechanics alone.

[Watch Dahlia take a bow](dahlia.jpg) · [Find Marlowe among the leaves](marlowe.jpg) · [The crossing](take-a-bow.jpg) · [Design notes](mantis-plan.md)

## The fly race

| Across 24 cycles per version | Before | With the mantises |
| --- | ---: | ---: |
| Gus, catches / attempts | 64 / 96 | 75 / 96 |
| Gandalf, catches / attempts | 89 / 155 | 82 / 150 |
| Gus, mean hunger | 59.4% | 54.0% |
| Gandalf, mean hunger | 29.6% | 30.2% |
| Gus, time at maximum hunger | 15.8% | 9.4% |
| Gandalf, time at maximum hunger | 0% | 0% |
| Gus wins | 5 | 4 |
| Gandalf wins | 14 | 13 |
| Draws | 5 | 7 |

The daily standings and the catch totals use two different clocks. Catch totals cover full 06:00–06:00 cycles. The journal closes at midnight, so the first score in each four-day sequence covers 18 hours and the last six hours count toward the next contest. The 24 closed scorecards totalled 64–87 before and 67–80 after, in Gus–Gandalf order. Gus can improve his catch total without gaining wins.

| Seed | Gus before | Gus after | Gandalf before | Gandalf after |
| --- | ---: | ---: | ---: | ---: |
| 75 | 12 | 14 | 13 | 14 |
| 3 | 11 | 12 | 15 | 14 |
| 99 | 9 | 12 | 16 | 15 |
| 212 | 8 | 14 | 14 | 12 |
| 47 | 11 | 9 | 16 | 13 |
| 801 | 13 | 14 | 15 | 14 |

Gus gained catches on five seeds. Seed 212 accounted for six of his 11 extra catches. The six independent starts give a useful balance check, but four successive days in the same habitat share state. The same seed also produces different later encounters once a fly changes direction. Individual tanks will vary.

## What changed around the flowers

In the first 12-cycle trial, the rivals fell from 76 catches to 64. Dahlia often struck too early. I reduced her lure radius from 6.4 to 4.85 habitat units, raised the minimum separation from the two existing hunters and gave her a longer rest. She now waits for the fly to finish its approach. A bloom can attract a replacement after 34 seconds when a mantis eats. The fly population still has the same 17 slots. Each capture uses the same prey identity and contact check, and only Gus and Gandalf score in their rivalry.

- **Dahlia** caught 74 flies. She had 36 ordinary public catches, eight encores, 30 private meals and four misses. She had a witnessed catch in 23 of the 24 cycles. Her 24 closed scorecards showed 65 distinct fans counted once per day.
- **Marlowe** ate 18 flies and fooled at least one visitor in every cycle. He recorded 221 daily observer credits in the closed scorecards. Gandalf deliberately looked away 73 times, tracked separately. Marlowe dropped onto stone three times and folded under a branch 23 times. He spent about 1% of the time playing dead.
- **The double act** succeeded naturally six times. Marlowe applauded six times. Four witnesses looked back and caught him. A rehearsal with the player never adds natural credits. The automated tests cover an early cue, a missed cue, a win, interruptions by both alarm and race, and leaving mid-show.
- **Other encounters** included 17 real distractions for Mamba across 12 cycles, 11 encounters with Milo on a climb or fall, eight salad inspections, six cricket interviews and two dragonfly perch mix-ups. Neither Gus’s “Adequate” nor a rebound catch occurred in this final sample. A focused test verifies the rebound only counts when Gus catches the very fly that escaped.

## Visibility and performance

At 1440 × 900 the Ambient director framed 297 of 507 mantis events (59%). A plain tour framed 188 (37%). Projection checks only establish whether the actor is in frame. A foreground leaf can still hide the action. Clear classroom moments were 525 of 1,283 before and 493 of 1,265 after. Average simultaneous speech was 3.17 and 3.15 lines, with peaks of 18 and 15 before the bubble layout pass.

The simulation sampled the save schema every five seconds and found no invalid snapshots. The largest serialized request grew from 22,921 to 23,754 bytes. The two actors’ update averaged about 0.07 ms per simulation tick on this machine. Browser spot checks of the previous live build and the local production build at 1440 × 900 and 3440 × 1260 on an RTX 2080 Ti gave 16.7 ms median and 16.8 ms at the 95th percentile across 200 frames per case. Short samples at a 60 Hz display limit can miss intermittent stalls.

**Follow-up.** Check the crab game on more seeds. Shell captures went from 56 to 37, Octa’s pokes from 14 to nine and cricket disappearances from three to four. The mantises share visitors and food with other routines. This comparison cannot isolate a cause for the change in captures.

## Reproduce in PowerShell

Run both versions from the same checkout. Each command uses four cycles per seed at 15 ticks per second. Each output row is one dawn-to-dawn cycle.

```powershell
$env:NO_MANTIS = '1'
node --experimental-strip-types tools/review-habitat.mjs 4 15 75 3 99 212 47 801 > before.jsonl
Remove-Item Env:NO_MANTIS
node --experimental-strip-types tools/review-habitat.mjs 4 15 75 3 99 212 47 801 > after.jsonl
```

The control omits the actors and their effects on the residents. The original first three baseline seeds ran against commit `27a9ae0` with extra hunger counters. Timing varies by machine. `frog` and `climber` are cycle catches, `lastScore` is the journal result, `playbill` contains closed daily records, and `mant` counts natural events.
