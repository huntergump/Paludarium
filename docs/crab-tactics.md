# Vlad and Carmilla learn from failed raids

**Keep early diversions.** The crabs scored 20% more often and had six fewer scoreless days. They kept scoring into the fourth day, when the old tactics tended to stall. The rivalry still has quiet spells. Nine of 18 habitats went at least a full day between scores or at one end of the run.

## Matched results

| Across 72 habitat days per version | Previous | Early diversion | At the crossing |
| --- | ---: | ---: | ---: |
| Shell deliveries | 140 | 168 | 152 |
| Vlad / Carmilla | 70 / 70 | 90 / 78 | 77 / 75 |
| Shell pickups | 329 | 416 | 405 |
| Delivery rate per pickup | 42.6% | 40.4% | 37.5% |
| Days with no score | 10 | 4 | 11 |
| Gaps of at least one day | 14 | 10 | 14 |
| Gaps of at least two days | 5 | 0 | 4 |
| Habitats with a day-long gap | 12 / 18 | 9 / 18 | 13 / 18 |
| Longest gap | 35m 38s | 23m 41s | 35m 04s |
| Deliveries by day of run | 50 / 38 / 27 / 25 | 51 / 37 / 39 / 41 | 60 / 33 / 29 / 30 |
| Original six starts | 37 | 54 | 57 |
| Twelve additional starts | 103 | 114 | 95 |

A **stalemate** is a continuous gap of at least 720 simulation seconds without either crab scoring. A gap spanning two dawns counts once. The initial wait and any unfinished wait at the end are included at their observed length. A **scoreless day** is a 06:00–06:00 cycle with no delivery. A long wait can straddle dawn without either day being scoreless.

The first six starts include the long dry spells from the [original investigation](crab-captures.md). The other twelve were the follow-up group. With early diversions, deliveries improved in 11 starts, declined in five and tied in two. The most dramatic change was seed 75, from three to 13 deliveries. Seed 47 went the other way, from 13 to six. Vlad earned 53.6% of the new total. Both crabs gained deliveries.

## What changed in the habitat

- **Raid memory.** A crab remembers its six most recent interceptions until it scores. Each entry includes the path, lane, attacker and whether it was hauling a shell. After two failures it weighs those encounters when choosing both the crossing and the route into or out of a base. It can still use a dangerous edge if there is no better way through. Existing saves start with an empty history.
- **Patrol timing.** At the last junction before crossing, a repeatedly tagged crab can crouch and watch a visible patrol. It moves when the way clears or after a short bounded wait. It keeps moving through a clear opening instead of pausing at random.
- **Diversions.** After three failures, an available recon shrimp or dragonfly can draw the opposing guard up toward the roots or to a different height above the bank. A guard needs sight of the scout and a valid path to investigate. Rescues take priority and close contacts can still end a raid. The crab’s plan, crew status, speech and event history show the manoeuvre.

| What happened on the approach | Early diversion | At the crossing |
| --- | ---: | ---: |
| Crabs waiting for a patrol | 107 | 140 |
| Left cover early | 72 | 116 |
| Dragonfly guards drawn / attempts | 368 / 391 | 208 / 367 |
| Shrimp guards drawn / attempts | 202 / 267 | 110 / 230 |
| Deliveries after a guard was drawn | 78 | 52 |

An attempt starts when a scout accepts a route. A pursuit counts when the guard commits to investigating. The delivery count follows the same raider until a tag, empty base or score. It shows which deliveries followed a diversion, without assuming all of them needed one.

The crabs got to **87 more shells**. Their return rate actually slipped by 2.2 percentage points. Recruits still made 747 tags, up from 711. The crabs personally stopped 265 outbound raids, down from 354. The biggest remaining opportunity is the trip home.

## Trial design

The [per-start results](crab-raid-results.csv) cover the previous 72 days and 144 new days. All three versions used the same 18 starts, four consecutive dawn-to-dawn days per start at 15 ticks per second. Dahlia, Marlowe and the crews were present throughout. The headless tests used normal habitat geometry and no user input. Each independent start carries state across its four days. These are paired gameplay checks, with no independent holdout after selecting the timing.

The previous version is the archived full-game trace from `624798f`. Both new versions included memory and patrol waits. Early diversions let scouts act during the approach. The other version required the crab to have the crossing as its next path segment and let dragonflies investigate for six seconds instead of five. Both gave shrimp six seconds. The comparison measures these combined tactics. It does not isolate each feature’s contribution.

Every recorded delivery and tag reconciled with the game counters. Every pickup ended in a delivery, forced drop or unfinished carry. All sampled saves passed validation. To replay the chosen version from the repository root in a fresh PowerShell session, run

```powershell
New-Item -ItemType Directory -Force tmp/raids | Out-Null
$env:NO_MANTIS = '0'
$env:CRAB_REVIEW = 'full'
node --experimental-strip-types tools/review-habitat.mjs 4 15 75 3 99 212 47 801 141 142 143 144 145 146 147 148 149 150 151 152 > tmp/raids/early.jsonl
node tools/summarize-raids.mjs tmp/raids/early.jsonl
Remove-Item Env:CRAB_REVIEW, Env:NO_MANTIS
```
