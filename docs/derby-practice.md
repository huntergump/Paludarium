# The last pass before the bell

16 December 2026 · [Previous review](derby-review.md) · [The countdown](derby-count.jpg)

**Both practice routines now matter at the start.** The speed formula and form draws are unchanged. With the new routines, day-to-day changes in each racer's meter change who wins roughly one race in ten.

| Racer | Winners changed before | Winners changed now | Change in percentage points | Mean absolute time effect before → now | New starting range |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pippa | 1.00% | 7.76% | +6.76 | 0.14 → 0.99 s | 19.6–94.5 |
| Dazzle | 0.01% | 10.60% | +10.59 | <0.01 → 1.55 s | 29.7–100 |
| Mamba | 11.99% | 10.91% | −1.08 | 1.52 → 1.45 s | 37.4–100 |

For each racer, compare the winner using that day's actual starting meter with the winner after replacing only that meter with its own mean for the build. All three form draws, the other two meters, strokes and course stay fixed in each pair. A race can change in multiple comparisons, so the percentages overlap.

## What happened in the habitat

Pippa counts breaths on her last trip through the [leaning whitewall](derby-tire.jpg). A friend’s encouragement helps. A startle while she counts can break her concentration. Four calm finishes averaged 30.2 nerves at the bell. Seven lost counts averaged 88.8. On one day she never passed the tire during the final return. A racer already close to the line can miss that opportunity.

Dazzle can take a victory twirl before the race has even begun. Attention encourages it. Yesterday’s defeat tilts the odds toward a quiet drill instead. Six quiet days averaged 29.8 arrogance at the start, while all six showy days reached 100. Both racers keep the result through the bell, including across reloads. Late conversations and taps can still change their meters.

| Situation | Replay win rate |
| --- | ---: |
| Pippa kept count | 43.13% |
| Pippa lost count | 27.53% |
| Dazzle practised quietly | 38.75% |
| Dazzle showed off | 19.48% |

These groups also had different opponents’ meters. Use the paired comparison above for isolated effects. The 12 habitat races went to Pippa twice, Dazzle six times and Mamba four times. Across the 60,000 replays the win shares were 32.98%, 29.12% and 37.90%, respectively.

## Mamba and the camera

Mamba lost focus 98 times across 12 days, averaging 8.17 interruptions a day and 20.45 points lost per exchange. Octa led with 25, followed by Leto with 13 and Milo with 12. On the six days with a late interruption, restoring only the points lost in the final exchange raised Mamba's replay win rate from 33.23% to 45.66%.

Ambient had the racer in frame for **all 23 completed routines and all six final-hour distractions** at 1440 × 900. Across the entire day it framed 54 of 98 interruptions (55.1%, previously 51.0%). The previous run did not record late framing separately. These are camera projections at the instant of the action. A leaf or another resident can still get in the way. The journal names the first and late distractors, shows the points lost and indexes each entry under both participants.

## Habitat checks

- The [cup](derby-cup.jpg) lies on the mossy bank. A fork of the exit root catches the tire. Adjusted starts keep all three routes within 0.003 world units of one another, around 93.22 units long. Existing personal bests still apply.
- Science now uses a [broken CRT, desktop drive and keyboard](science-crt.jpg). A student can still swim inside. All 526 school routes and Octa's jar hiding places passed their checks.
- The last racer crossed after 80.5 seconds on average, previously 81.4. Clear school moments went from 254/634 to 264/636. Peak simultaneous speech bubbles fell from 14 to 13. All sampled saves passed validation.
- A Chromium race sample at 3440 × 1260 on an RTX 2080 Ti measured 16.7 / 16.8 / 16.8 ms at p50 / p95 / p99 across 200 intervals, with none over 24 ms. The drawing buffer was 3304 × 1210. This is one short check on one machine. The three new seed runs ran concurrently, so their CPU timings are unsuitable for a direct comparison with the previous serial run.

## Repeat the review

Use a UTF-8 shell. The [baseline](derby-review.md) is commit `6d2f0e4`. Both builds used seeds 75, 3 and 99, four consecutive days per seed, 15 simulation ticks per second and no player input. The review reuses each of the twelve observed starts with 5,000 sets of form draws. This estimates the effect of the meters under those conditions. More habitat days would narrow the uncertainty in how often each routine occurs.

```sh
node --experimental-strip-types tools/review-habitat.mjs 4 15 75 3 99 > derby.jsonl
node --experimental-strip-types tools/review-derby.mjs derby.jsonl
```
