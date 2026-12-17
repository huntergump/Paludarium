# Pixel’s escape and the rest of the habitat

Review of `4dbfd03` · 17 December 2026 · Ambient view

The [follow-up results](pixel-follow-up.md) cover the changes in the workspace. The [interactive comparison](pixel-comparison.html) shows each screen and input condition.

**Pixel usually gets out on the second opening he notices.** The median first escape took 3.31 elapsed habitat days at 1440 × 900 and 4.15 at 3440 × 1260. At the default 12 minutes per day, that is about 40 and 50 minutes of active play. He learns to stick to the glass at almost exactly the same time on both screens.

## What happens when Leto flips Milo

Ten full habitats ran for 52 days. Leto created **172 openings**, averaging 3.31 per day and lasting 3.31 seconds on average. The counts below follow the actual rescue and Pixel’s response. The journal announced 12 discoveries because it only records the first clue for each version of Pixel.

| Outcome | Openings |
| --- | ---: |
| Still learning the jump | 64 |
| Away after escaping | 59 |
| Trained and present, off the glass throughout | 13 |
| Reached the glass or already on it, outside sight range | 15 |
| Saw it, still reacting when it closed | 7 |
| Saw it, approaching when it closed | 5 |
| Escaped | 9 |

He saw **21 of 49** openings while trained and present (43%), or **21 of 172** including learning and time away (12%). He missed **12 of the 21** he saw (57%). Nine of ten starts produced a first escape within four days. The other run ended after four days with Pixel still inside. Four replacement Pixels parachuted back during the study.

## How long players can expect to wait

Each row uses the same 96 fresh starts, followed until the first escape. Sight rates count openings that began with Pixel trained and present. Miss rates count only openings he actually noticed. All times are elapsed habitat days from a fresh start at 6 am. The middle half covers the 25th through 75th percentiles.

| Screen and input | Seen | Missed after seeing | Median | Middle half | 90th percentile | Out by 4 days |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1440 × 900, hands off | 205/446 (46%) | 109/205 (53%) | 3.31 | 2.42–3.53 | 5.07 | 73/96 |
| 3440 × 1260, hands off | 228/770 (30%) | 132/228 (58%) | 4.15 | 3.18–5.08 | 6.36 | 47/96 |
| 1440 × 900, input every minute | 231/719 (32%) | 135/231 (58%) | 3.83 | 3.32–5.07 | 6.49 | 48/96 |
| 3440 × 1260, input every minute | 224/1006 (22%) | 128/224 (57%) | 4.49 | 3.37–6.12 | 8.36 | 39/96 |

On the two hands-off screens, the median first landing came at **1.89 and 1.88 days**. First notice came at **2.48 and 3.13 days**. By day six, 96/96 and 82/96 had escaped. One ultrawide run lasted 12.11 days. Input once per minute directly interrupted 18 and 19 noticed attempts, respectively. It also interrupted jumps and walks before Pixel had a chance to see the opening.

### Why the second attempt feels earned

| Hands off | First sighting successes | Later sighting successes | Escaped on sighting two | Missed while reacting / walking / out of air |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 15/96 (16%) | 81/109 (74%) | 59/96 | 41 / 61 / 7 |
| 3440 × 1260 | 7/96 (7%) | 89/132 (67%) | 56/96 | 46 / 78 / 8 |

The [first reaction](../src/world/gecko.ts#L309) takes 2.30–3.95 seconds. The gap stays open for 2–5 seconds. Turning, walking and squeezing through still take time. Once he has a clue, Pixel can camp by the log. His reaction drops to 0.22–1.40 seconds awake or 1.25–2.43 seconds asleep. He escaped on 57/76 and 67/94 occasions when he spotted the gap from a sleeping stakeout.

### A way to reduce the ultrawide disadvantage

Pixel notices movement within 53% of screen height. That radius spans 33% of a standard screen’s width and just 19% of the ultrawide’s. **68 of 96** matched starts took longer on ultrawide.

A replay-only experiment gave him the same relative horizontal peripheral vision as a 16∶10 screen. His walking distance, speed and the opening timer stayed unchanged. He spotted 230/635 eligible openings (36%), missed 134/230 (58%) and still escaped on just 7/96 first sightings. The median fell from **4.15 to 3.47 days** and the 90th percentile from **6.36 to 5.42**. In matched runs, 28 improved, 60 were unchanged and 8 took longer. A longer detection range sometimes made him start a chase he could never finish.

## Performance

**Steady movement looked smooth. Finding a takeoff spot can cause a hitch.** A local Chromium preview on an RTX 2080 Ti sampled 180 frames per state after a 30-frame warmup, on each of the two screens. Pixel rested on land, rested on the glass or walked on the glass. All six samples had 16.7 ms median and 16.8 ms 95th-percentile frame intervals. One of 1,080 intervals exceeded 24 ms (33.5 ms during ultrawide walking). The renderer used 1944 × 1215 and 3304 × 1210 buffers. These short, controlled samples excluded launch searches and server traffic.

Across full simulations, the typical daily 95th-percentile Pixel update cost about 0.05 ms, including while a gap was open. The [perch search](../src/world/gecko.ts#L190) occasionally tests many blocked paths. An isolated CPU benchmark compared the current search with checking candidates in closest-first order, using the same visibility rules.

| Screen | Camera positions | Current median / p95 | Closest first median / p95 | Searches over 16.67 ms, current → candidate |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 120 | 17.55 / 39.58 ms | 1.17 / 4.34 ms | 61 → 0 |
| 3440 × 1260 | 120 | 11.70 / 27.04 ms | 1.29 / 4.54 ms | 39 → 0 |

Both methods chose the same perch all 240 times. Visibility checks fell from 6,176 to 915 (85%). These are search costs in Node. A browser test involving live jumps should follow any change.

## Other gameplay and save checks

- **Science class can produce an invalid save.** One of 7,488 snapshots sampled every five seconds failed, and the same seed reproduced it around 11:40 am on Day 6. The [lab snapshot](../src/world/academy.ts#L162) can still reference the room’s presenter after the student returns to their seat. The room then supplies `-1` for `school.lab[0]`, outside the [allowed student range](../src/save.ts#L131) of 0–23. The server rejects that snapshot. A guest save left in that state could also fail to reload. No live account data was tested. The largest payload was 24,743 bytes against a 32 KiB limit.
- **Gandalf wins through volume.** He won 30 daily contests, Gus won 11 and 11 tied. Gandalf caught 171 flies in 369 attempts (46%). Gus caught 134 in 197 (68%). The daily scoreboard resets at midnight, while catches were sampled dawn to dawn. Each seed’s first scoreboard covers a shortened day.
- **The crabs kept scoring.** Vlad delivered 56 shells and Carmilla 47. Four of 52 days had no captures. The longest gap was 1,462 seconds, just over two days.
- **The derby had three competitive racers.** Pippa won 22, Mamba 17 and Dazzle 13. Octa landed 23 pokes and the crickets recorded 10 disappearances.
- **Quieter fish still get some camera time.** Velour’s reviews were clearly in view for at least one second 21/35 times. Marshal’s calls met that threshold 58/118 times.

## Recommended order

1. Keep a valid Science presenter ID for the lifetime of the experiment, or omit the finished presentation from saves. Test save and reload as the presenter returns to their seat.
2. Check launch perches closest first. Verify the choice on live Ambient jumps and parachute returns, then measure frame times again.
3. Normalize horizontal awareness on wide screens. Preserve the slow first reaction, physical walking speed and 2–5 second opening. Recheck input-heavy play after tuning.

## Evidence and reproduction

[All 480 first-escape trials](pixel-escapes.csv) include the seed, input interval, milestones and counts. A widerSight value of 1 marks the experiment. Match rows by trial for comparisons.

Ten full simulations ran the residents, collisions and Ambient camera at 15 updates per second for 561,600 updates. The 480 targeted runs replayed four recorded four-day camera and rescue schedules, using all 24 block orders four times across 96 Pixel seeds per condition. Each run ended at the first escape or 16 days, and all escaped. Replays used the real gecko and geometry with a fixed approximation of the collapsed 327 × 165 event log. Conversation partners were suppressed. The input test called Pixel’s disturbance handler every 60 active seconds if he was on the glass or jumping onto it. Reusing schedules limits the variety of Leto rescues. These results estimate play under controlled conditions and do not measure live player sessions.

Run in PowerShell 7 from the project root. Seed 147747756 failed validation at the time of the original review. The commands below use the updated tools to compare both sight rules. The isolated benchmark should run without concurrent simulations.

```powershell
New-Item -ItemType Directory -Force tmp | Out-Null
$env:PIXEL_REVIEW = '1'
$full = foreach ($seed in 75,3453417,18784321,147747756,714118550,8950912) {
  $file = "tmp/grip-full-$seed.jsonl"
  node --experimental-strip-types tools/review-habitat.mjs 6 15 $seed > $file
  $file
}
$env:PIXEL_REVIEW = 'record'
$paths = foreach ($seed in 9132499,4923201,30913834,991332772) {
  $file = "tmp/grip-path-$seed.jsonl"
  node --experimental-strip-types tools/review-habitat.mjs 4 15 $seed > $file
  $file
}
$env:PIXEL_REVIEW = 'old-wide'
node --experimental-strip-types tools/replay-pixel.mjs 0 96 $paths > tmp/previous.jsonl
Remove-Item Env:PIXEL_REVIEW
node --experimental-strip-types tools/replay-pixel.mjs 0 96 $paths > tmp/current.jsonl
node --experimental-strip-types tools/summarize-pixel.mjs --csv tmp/previous.csv tmp/previous.jsonl
node --experimental-strip-types tools/summarize-pixel.mjs --csv tmp/current.csv $full $paths tmp/current.jsonl
node --experimental-strip-types tools/benchmark-pixel.mjs
```
