# Driftwood Derby gameplay and performance review

16 December 2026 · [The new course](driftwood-derby.jpg) · [Dazzle training in the Beetle](derby-beetle.jpg)

## What decides a race?

**Mamba’s last distraction makes a difference.** On six of the twelve days someone broke Mamba’s focus in the final habitat hour. On those days Mamba won 35.7% of the paired replays. Restoring only the points lost in the last exchange, capped at 100, raised that to 50.0%. There was only one late exchange on each of those days. All six happened within 17 habitat minutes of the start.

Across the new course sample, 20 residents caused 102 actual drops in focus, averaging 8.5 per day (7–11) and 20.6 points each. Octa led with 22, followed by Leto with 15, Gus with 12 and Riff with 11. Focus recovers by 0.44 points per second of active training. Mamba dipped below 20 five times and recovered before every start. The old course had 112 drops and four in the final hour. These counts include every exchange, even though the journal highlights only the first per racer per day.

The Ambient camera framed Mamba at 52 of 102 interruptions (formerly 54 of 112) at 1440 × 900. That measures the position at the instant of contact. Leaves, other residents and delayed speech can still obscure the exchange.

| Racer | Starting meter range | Average | Actual wins in 12 | Win rate in replays | Winners changed by daily variation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pippa · nerves | 81.1–89.4 | 85.0 | 3 | 34.59% | 1.00% |
| Dazzle · arrogance | 90.00–90.12 | 90.07 | 2 | 24.86% | 0.01% |
| Mamba · focus | 26.8–92.6 | 63.0 | 7 | 40.55% | 11.99% |

The last column asks how often the winner changes if just that racer's starting meter is replaced with its own 12-day mean. On the old course the results were 0.73%, 0.54% and 11.10% respectively. Day-to-day variation in nerves moved Pippa’s finish by an average of 0.14 s. Dazzle’s typical change was under 0.01 s. Mamba’s was 1.52 s.

| Changing only this meter | Win rate at 0 | Win rate at 100 | Mean time change from 0 to 100 | Win rate with 20 fewer points than observed |
| --- | ---: | ---: | ---: | ---: |
| Pippa | 60.42% | 30.39% | +3.78 s | 40.56% |
| Dazzle | 55.43% | 22.13% | +4.36 s | 30.97% |
| Mamba | 7.16% | 65.87% | −9.17 s | 27.57% |

The endpoints illustrate what the speed rule permits. Nerves and arrogance converge toward time-of-day targets, erasing much of what friends do early in the day. High arrogance consistently penalizes Dazzle even on days when it barely varies. Each racer draws independent form at the start. The meter at the bell sets pace for the whole race, so Pippa calming down mid-lap has no further effect on speed. This release keeps those rules unchanged.

## Course and timing

The racers pass through a whitewall tire caught on rock, under the slate bridge, through both open sides of the Beetle, beneath a root, past a chipped mug and around a rusty anchor. The three routes measure 93.216–93.221 world units. The mean time to the **last** finisher went from 60.1 s to 81.4 s. The old personal bests are archived separately because they cover a shorter distance. Lifetime wins and adult predictions carry forward. A saved race that straddles the upgrade still awards the win and picks. Its mixed-distance times are excluded from personal bests. Split timing now includes the first simulation step.

Previously the racers kept returning to the caps after the 13-second ceremony. They now have 6.8 seconds from the last crossing to approach and bow, then swim back along the course to separate resting places. The route tests check body clearance at 3,001 positions per lane, interrupted passages during Water is Frozen, and recovery after a save.

## Performance and the rest of the habitat

The seahorses now check whether a nearby speaker can talk before testing sight lines, and retry unsuccessful searches around three to four times per second. The new static salvage is batched. Timings below are means of daily percentiles for the derby update alone, in microseconds. They exclude rendering and other residents’ own updates.

| Phase | Old p50 / p95 / p99 | New p50 / p95 / p99 |
| --- | ---: | ---: |
| Training | 11 / 304 / 1,089 | 13 / 75 / 465 |
| Race | 9 / 24 / 40 | 12 / 30 / 50 |

The slowest training updates improved, while typical updates and the race itself became slightly more expensive. On one RTX 2080 Ti in Chromium, 200 race frames after warm-up at each size gave these frame intervals in milliseconds.

| Browser viewport | Drawing buffer | Old p50 / p95 / p99 | New p50 / p95 / p99 |
| --- | --- | ---: | ---: |
| 1440 × 900 | 1944 × 1215 | 16.7 / 16.8 / 16.9 | 16.7 / 16.9 / 17.0 |
| 3440 × 1260 | 3304 × 1210 | 16.7 / 16.8 / 16.9 | 16.7 / 16.8 / 16.9 |

A further 2,100 ultrawide intervals on the new build peaked at 17.1 ms, with none over 24 ms. The frame cap and adaptive resolution limit what this tells us about slower GPUs or longer sessions.

Across 12 days per build, both had 27 shell captures and 36 science trials. Shrimp hires went from 52 to 56 and seahorse catches from 2 to 4 in 13 attempts each. Average simultaneous speech bubbles went from 3.13 to 3.15 and peak count fell from 16 to 14. Clear school moments fell from 274/635 (43.1%) to 254/634 (40.1%). Check that trend across more seeds before changing the camera. No invalid snapshots surfaced. Peak save size rose from 22,704 to 23,208 bytes. In the separate shrimp regression fixture, seed 44’s first recruitment moved just past three minutes. Its observation window now covers four minutes with the same assertions.

## Suggested next changes

1. Give Dazzle a real choice on the final approach. A showy lap could earn cheers and inflate arrogance, while a quiet practice run could bring it down. Let that choice last until the bell.
2. Give Pippa a calming ritual at the tire. A clean pass or a friend's encouragement there could carry into the race. Measure the effect before increasing either meter's speed coefficient.
3. Keep Mamba's interruption frequency. Prioritize a brief view of the final exchange and name the distractor in the journal when it matters. Check that this still gives quieter school moments enough time on camera.

## Reproducing the sample

Run from the repository root in a shell that writes UTF-8. Each build used four consecutive habitat cycles per seed, 15 ticks per second, normal clock speed, no user input and no radio games. The baseline used the previous course at `2d76475` with the same recording hooks.

```sh
node --experimental-strip-types tools/review-habitat.mjs 4 15 75 3 99 > derby.jsonl
node --experimental-strip-types tools/review-derby.mjs derby.jsonl
```

The second command checks the reconstructed splits against the simulation within 0.1 ms, then replays each day's lane lengths and starting meters with 5,000 sets of form draws. Each comparison holds the draws, stroke and other racers fixed. These 60,000 replays share just 12 sets of starting conditions. Rare events and long-term win shares remain uncertain.
