# Pixel on ultrawide screens

**Pixel’s typical first escape is now about eight minutes earlier on ultrawide in Ambient view.** The first sighting remains hard. Seven of 96 attempts succeeded on both versions. At 1440 × 900, every matched escape time stayed the same.

[Explore the escape curves](pixel-comparison.html) · [Original review and reproduction commands](pixel-review.md) · [Original trials](pixel-escapes.csv)

## Matched replays

These are elapsed habitat days. The default day lasts 12 active minutes. The arrows compare the original sight rule with the new one, using the same 96 Pixel seeds in each row. The four conditions account for 384 new trials.

| View | Median | 90th percentile | Escaped by four days | Escaped by six days |
| --- | ---: | ---: | ---: | ---: |
| 3440 × 1260, hands off | 4.15 → 3.47 | 6.36 → 5.42 | 47 → 55 | 82 → 87 |
| 3440 × 1260, input every minute | 4.49 → 4.27 | 8.36 → 7.46 | 39 → 45 | 69 → 74 |
| 1440 × 900, hands off | 3.31 → 3.31 | 5.07 → 5.07 | 73 → 73 | 96 → 96 |
| 1440 × 900, input every minute | 3.83 → 3.83 | 6.49 → 6.49 | 48 → 48 | 84 → 84 |

[Peripheral vision](../src/world/glass.ts) now extends horizontally on screens wider than 16∶10. Pixel still has to turn, cross the full physical distance and squeeze through before the log swings back. The 1–3 day learning period, air, movement and timing rules are unchanged.

- **Hands off on ultrawide**, he noticed 228/770 eligible openings (29.6%) under the original rule and 230/635 (36.2%) now. The share of noticed openings he missed barely changed, from 132/228 (57.9%) to 134/230 (58.3%). The new misses included 42 while reacting, 84 en route and eight when he ran out of air. He escaped earlier in 28 matched runs, at the same time in 60 and later in eight.
- **With input every minute on ultrawide**, notices rose from 224/1,006 (22.3%) to 231/867 (26.6%). He escaped earlier in 31 runs, at the same time in 56 and later in nine. Input can dislodge him during a jump or while on the glass.
- **Each trial stops at the first escape.** Shorter trials include fewer rescues. The notice rate counts rescues that began while Pixel was trained and present. Each row reuses four recorded four-day Ambient tours with the original rescue schedules, so there are fewer independent Leto routines than Pixel starts.

## Full habitat checks

The original 52 days at 1440 × 900 reproduced the same 172 openings, 21 notices and nine escapes. The crabs delivered 56 and 47 shells. Gandalf won 30 fly contests, Gus 11 and 11 tied. Pippa won 22 derbies, Mamba 17 and Dazzle 13. All 52 individual days matched their previous competition results.

Four fresh ultrawide habitats ran five days each with both sight rules. Other residents were free to react and change their routines. Pixel noticed 8/32 eligible openings with the old rule and 10/32 with the new one. Three of four escaped within five days each way. The sample was small and which three escaped changed. A wider view helps him learn where to wait but can also send him after a distant opening.

The four new habitats produced more air depletions under the new rule (42 versus 21). The bigger matched replay set showed no consistent increase. Hands off, air depletions per elapsed day fell from 2.05 to 1.96. With input they rose from 0.96 to 1.05. I would keep the air settings for now.

**All 13,248 snapshots passed validation** across 92 simulated days, including the previously failing Day 6 of seed 147747756. [Science](../src/world/academy.ts) now retains the presenter independently of who is standing up. Restoring the result no longer recalls a seated student. An older guest save containing the released speaker value of −1 can load without the stale animation. Server validation still rejects that value. The largest save measured 24,743 bytes, within the 32 KiB limit.

## Performance

The [new search](../src/world/gecko.ts) ranks projected takeoff and parachute perches before checking for obstructions. In a paired Node benchmark the selected perch matched at 240/240 camera positions. Visibility checks fell from 6,176 to 915. The paired test reran the old algorithm in the same process to limit machine-load differences from the earlier review.

| Screen | Median search time | 95th percentile | Searches above 16.67 ms |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 15.60 → 1.09 ms | 36.44 → 4.29 ms | 59 → 0 of 120 |
| 3440 × 1260 | 10.36 → 1.27 ms | 25.50 → 4.84 ms | 36 → 0 of 120 |

A separate Chromium test matched 120/120 perch choices on moving Ambient cameras. The 95th percentile for the search fell from 14.3 to 2.1 ms on standard and 5.5 to 2.9 ms on ultrawide. Pixel also completed a parachute landing at both sizes and returned to the glass on ultrawide.

In steady play, all six 180-frame samples had a median frame interval of 16.7 ms and a 95th percentile of 16.8 ms. No interval exceeded 24 ms. These short local measurements cover resting on land, resting on the glass and walking on the glass. Expensive searches are less likely to cause a hitch. Other work in a frame can still push it over budget.

## Verification

The production build and all 235 automated tests passed. The build retained the existing Vite warning about a large JavaScript bundle. The browser tests used an instrumented guest preview without live account traffic. The [original review](pixel-review.md) includes the paired replay and isolated benchmark commands. Use PowerShell 7 for the extra full habitats.

```powershell
foreach ($mode in 'old-wide','ultrawide') {
  $env:PIXEL_REVIEW = $mode
  $files = foreach ($seed in 46321,158209,777401,1681479) {
    $file = "tmp/compare-$mode-$seed.jsonl"
    node --experimental-strip-types tools/review-habitat.mjs 5 15 $seed > $file
    $file
  }
  node --experimental-strip-types tools/summarize-pixel.mjs $files
}
Remove-Item Env:PIXEL_REVIEW
```
