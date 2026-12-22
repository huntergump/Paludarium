# Shoreline and Ambient review

Gus closes much of the fly gap while Gandalf keeps his lead. The strongest result across both tests is less time with Gus at maximum hunger. Catch totals depend on the habitat and simulation rate.

## The fly competition

I compared the updated habitat with `da721d3` using the same seeds in each pair, with all residents present and no player input. Each simulation starts at 06:00. One habitat day is 720 active seconds. The catch counts below use dawn-to-dawn intervals. The game's scorecard closes at midnight, so the first scorecard in each habitat is six hours shorter. The two sets of numbers answer different questions.

| 52 days at 15 simulation steps per second | Before | After |
| --- | ---: | ---: |
| Gus catches / attempts | 134 / 197 | 157 / 230 |
| Gandalf catches / attempts | 171 / 369 | 172 / 362 |
| Gus hit rate | 68.0% | 68.3% |
| Gus mean hunger | 63.5% | 53.9% |
| Time Gus spent at maximum hunger | 19.5% | 8.5% |
| Days with Gus at maximum hunger more than half the time | 6 | 3 |
| Gandalf mean hunger | 36.4% | 36.9% |
| Gus resting on shore or floating | 85.9% | 84.3% |
| Gus wins / Gandalf wins / ties | 11 / 30 / 11 | 14 / 22 / 16 |
| Wins / wins / ties excluding each first short day | 7 / 26 / 9 | 10 / 18 / 14 |

Gus caught more flies on eight of ten seeds. He remembers low patches separately from higher fly activity and gives up on a barren spot after a wait. At the surface he can make a single kick toward a nearby hover or perch with a clear approach. When trailing Gandalf, he starts watching for that opportunity a little earlier. A fly that moves can still get away. Tongue reach, feeding value, fly population, respawns and Gandalf's hunting rules stayed the same.

I also ran five fresh seeds for three days each at 30 steps per second. Gus spent **7.5%** of his time at maximum hunger, down from **11.0%**, although mean hunger rose from 53.4% to 56.1%. Catches went from 44 to 43 for Gus and 50 to 48 for Gandalf. Scorecards changed from 5 / 8 / 2 to 3 / 5 / 7. The smaller sample also had more ties. The higher rate and the seeds both changed, so this check cannot isolate a rate effect.

## What Ambient actually showed

The original and updated camera watched the **same** live residents at 1440 × 900. The observer counted an action when the actor stayed in frame, outside the main controls and clear of solid scenery for at least 0.6 seconds within the event window. This measures an opportunity to see the action. A visitor can still miss it.

| Character | Original camera | Updated camera |
| --- | ---: | ---: |
| Jinks | 33 / 162 | 50 / 162 |
| Postie | 11 / 52 | 22 / 52 |
| Slink | 18 / 85 | 38 / 85 |
| Sift | 15 / 80 | 16 / 80 |
| Combined | 77 / 379 (20.3%) | 126 / 379 (33.2%) |

Across all monitored school actions, clear views rose from 1,070 to 1,083 out of 2,636. There is a tradeoff. Velour's reviews that stayed readable for a full second went from 24 to 22 out of 38. Marshal's calls went from 56 to 53 out of 117. The next camera work should focus on Sift's sightlines and keep nearby reviews and calls in shot.

## Other residents and history

- Shell captures fell from 103 to 92, with eight zero-capture days versus four. One seed accounted for eight of the eleven lost captures. In the separate 30-step run both versions had 37 captures, and zero-capture days fell from one to zero. Keep watching the stalemates before changing crab rules.
- Dahlia's meals rose from 64 to 71. Marlowe stayed at 39. Octa's successful pokes went from 23 to 25. Shrimp immunity awards stayed at 22. Pixel escaped ten times versus nine, with twelve logged misses in both runs.
- The grouped view averaged 93.2 rows per 100 events at the 52 daily samples. It shows the latest matching event with a repeat count and keeps separate days and participants distinct. All events retains the rolling 100. Highlights also keeps up to 32 older milestones, including Pixel's first glass landing and first escape.
- All sampled saves validated. The largest in the main run grew from 24,743 to 25,803 bytes, below the 32 KiB API limit. The database test also round-trips the full archive alongside a full leaderboard and 100 long rumours.

## Mobile rendering

On narrow screens and touch devices up to 1,100 CSS pixels wide, the renderer targets 60 frames per second. When frames repeatedly run long it steps down drawing density to 84% and then 70%, with a floor of one device pixel per CSS pixel within the existing pixel budget. Continued pressure lowers the target to 30. Sustained spare capacity allows a gradual recovery. The layout and camera use the full viewport throughout.

Offscreen fish, flies, dragonflies, shrimp, hermits, snails, crickets, Pumpkin, Splint and the turtles skip visual work. The simulation still runs for every resident. The browser pauses drawing while hidden.

A seeded local Chromium run used a 430 × 752 CSS viewport with an 860 × 1504 drawing buffer. The control disabled pacing and offscreen checks within the same build. Each normal sample covered 444–445 frames after warmup. All six samples averaged **59.9 fps** with a 16.8 ms 95th-percentile display interval.

| Scenario | Median frame callback before → after | 95th percentile before → after | Fish skipping pose updates on average |
| --- | ---: | ---: | ---: |
| Lunch | 6.0 → 5.5 ms | 9.1 → 8.9 ms | 26.9 of 28 |
| Driftwood Derby | 5.9 → 5.7 ms | 7.3 → 7.7 ms | 23.8 of 28 |
| Water is Frozen alarm | 3.6 → 3.4 ms | 4.7 → 4.4 ms | 26.2 of 28 |

Callback timings measure main-thread work including render submission. They exclude time waiting for the next display refresh. Small changes in the tail can go either way, as the derby sample shows.

With Chromium's 4× CPU slowdown, the 15.6-second lunch samples averaged **21.0 → 24.3 fps**. The median display interval went from 49.9 to 33.4 ms, while the 95th percentile stayed near 83 ms. The renderer reduced the buffer to 602 × 1052, about 51% fewer pixels. The second half averaged 27 fps, still below a sustained 30. This is a stress test on a desktop browser. Battery draw, thermal throttling and mobile Safari performance still need physical hardware measurements. The next performance investigation should profile long main-thread frames under load before cutting resolution further.

## Repeating the simulation

Run these commands from the project root in PowerShell. The reference camera comes from the baseline revision. Its small compatibility adjustment keeps the old timing of Slink's destination hint. The comparison camera consumes no gameplay randomness.

```powershell
New-Item -ItemType Directory -Force tmp | Out-Null
$source = git show da721d3:src/world/ambient.ts
$source.Replace("from './","from '../src/world/").Replace("a.recess.destination(i)","(i===7 ? a.recess.plans.find(p=>p.id===7&&!p.wait)?.goal : a.recess.destination(i))") | Set-Content -LiteralPath tmp/ambient-reference.ts -Encoding utf8
$env:PIXEL_REVIEW = '1'
$env:AMBIENT_REFERENCE = 'tmp/ambient-reference.ts'
node --experimental-strip-types tools/review-habitat.mjs 6 15 147747756 75 3453417 18784321 714118550 8950912
node --experimental-strip-types tools/review-habitat.mjs 4 15 9132499 4923201 30913834 991332772
Remove-Item Env:AMBIENT_REFERENCE
node --experimental-strip-types tools/review-habitat.mjs 3 30 17531 672421 5319911 8066193 472113
Remove-Item Env:PIXEL_REVIEW
```

Use the same seeds, day counts and step rates on the baseline revision for the gameplay comparison. The baseline does not need the optional reference module. Compare `frog` and `climber` for catches, `lastScore` for daily results and `priorCamera` and `school` for paired visibility. Repeated days in a single habitat are correlated.
