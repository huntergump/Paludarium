# Why Vlad and Carmilla stopped scoring

The [follow-up gameplay trial](crab-tactics.md) tests raid memory, patrol waits and two ways to time a diversion. The figures below describe the earlier rules at `624798f`.

**A good defence makes long stalemates possible. Dahlia and Marlowe change which raids run into that defence.** The [first review](mantis-review.md) found a 34% drop. On 12 fresh starts, the crabs scored 103 times with the mantises and 93 times without them. I would keep the mantises and the recruits as they are and test a change to how a repeatedly tagged crab plans its next raid.

## What repeated

Each row covers the same starts as its paired row. A capture counts only when a stolen shell reaches the raider’s home base. A shell dropped and picked up again starts a new carry. Scoreless days include both sides together.

| Starts | Mantises | Teammate tags | Pickups | Deliveries | Days without a score | Scores on days 1 / 2 / 3 / 4 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Original (24 days) | Absent | 227 | 130 | 56 | 3 | 22 / 13 / 12 / 9 |
| Original (24 days) | Present | 230 | 100 | 37 | 8 | 18 / 12 / 5 / 2 |
| Original (24 days) | Absent | Disabled | 166 | 109 | 0 | 34 / 23 / 26 / 26 |
| Original (24 days) | Present | Disabled | 160 | 110 | 0 | 31 / 29 / 31 / 19 |
| Original (24 days) | Present, lures off | 283 | 118 | 50 | 5 | 17 / 16 / 6 / 11 |
| Fresh (48 days) | Absent | 461 | 223 | 93 | 3 | 30 / 20 / 21 / 22 |
| Fresh (48 days) | Present | 481 | 229 | 103 | 2 | 32 / 26 / 22 / 23 |

In seven fresh pairs, the crabs scored more with the mantises. They scored less in four and tied in one. Seed 142 accounts for eight of the ten extra deliveries. The result gives little reason to expect a reliable advantage in either direction. Across all 18 normal pairs the totals were 149 without and 140 with, a difference of 0.125 captures per habitat day. The fresh pairs are the better check because the original drop prompted the investigation.

The change that tracks the reversal most closely is direct interception. Rival crabs stopped 34 more outbound raids in the original sample and 45 fewer in the fresh one. Teammates stopped more outbound raids in both samples, up 24 and ten respectively.

## Where the original 19 captures went

In the six original starts the crabs picked up 30 fewer shells, then delivered 37.0% of their pickups, down from 43.1%. At the old return rate, 100 pickups would have yielded about 43 scores. That puts roughly 13 of the 19 missing captures on getting to the shell and six on getting back. This is an accounting estimate. The two legs affect each other in play.

| Who stopped the raider | Outbound without | Outbound with | Forced drops without | Forced drops with |
| --- | ---: | ---: | ---: | ---: |
| Rival crab | 107 | 141 | 11 | 13 |
| Dragonfly | 96 | 106 | 36 | 23 |
| Shrimp | 73 | 87 | 15 | 12 |
| Trap | 21 | 11 | 12 | 15 |

“Outbound” includes raids and scouting. Seven other tags in each version interrupted recovery of a dropped home shell. Total teammate tags barely moved, from 227 to 230. **Teammates stopped 24 more outbound runs and forced 16 fewer drops. The crabs themselves stopped 34 more outbound runs.** The original decline was concentrated late. Days three and four produced 21 captures without the mantises and seven with them.

Two examples show why simply improving reconnaissance would miss the problem.

- **Seed 212** went from 15 deliveries to five. Both crabs had moved to Fern Crown on opposite banks. After the last delivery, 29½ minutes of simulation time passed with only two pickups. Shrimp forced both drops. Direct encounters accounted for 24 of 48 tags during that stretch.
- **Seed 75** ended with about 34 minutes without a delivery. On the approach to Reed Island, Carmilla tagged Vlad ten times on his way in and once on his way back. Neither seed recorded a raid at the wrong base during those dry spells.

## What the controls tell us

**Teammate tags are a strong brake on scoring.** When shrimp and dragonflies could still join, scout and rescue but their tag attempts failed, captures increased in every one of the twelve original comparisons. The two totals were nearly identical at 109 and 110. Both versions scored every day. This control includes the consequences of failed attempts for promotions, cooldowns and future positions. It measures the overall effect of enabling tags. It does not establish that the mantises made the recruits better.

**The fly lures changed the original outcomes.** Leaving both mantises in place and disabling their ability to redirect flies raised deliveries from 37 to 50, even as teammate tags rose from 230 to 283. Four starts improved, one tied and one got worse. That makes the timing and location of tags more informative than their total.

The [mantises](../src/world/theatre.ts) redirect hovering flies. [Dragonflies](../src/world/dragonfly.ts) can break off patrol to hunt those same flies. In the original starts the first recorded change in the crab game appeared 109–145 seconds after dawn. With both actors present and only fly luring disabled, **all 138 recorded events** in the first 180 seconds matched the runs without mantises, including their order, timestamps to the second and recorded crab state. The first differences then appeared at 207–237 seconds. This pins down a route for the early timing differences. It cannot assign every later tag to one particular lure.

## Next gameplay test

[The crabs](../src/world/shellGame.ts) already try another lane after two failures. After four they sprint and are harder for recruits to spot near the centre. Their route choice penalizes the last failed lane. It has no rolling history of tag locations or attackers. A direct collision at the far end of a route can still spoil every attempt.

I would test a short memory of **where and who stopped the last few raids**. After repeated losses on the same approach, delay departure until a patrol passes or enter the base from another direction. Keep traps, promotions and contact tags intact. Compare scoreless days, longest droughts, successful teammate tags and each crab’s win share on the same starts. No live rules were changed for this review.

## Method and reproduction

The headless review ran 54 four-day sequences at 15 ticks per second, 216 habitat days in total. Starts were paired by seed with 720 seconds per dawn-to-dawn cycle. The same habitat carries over for four days, so there are 18 independent starts for the normal comparison. The original six were selected for follow-up because of their earlier result. The 12 new starts are the independent check. There were no player interventions. The original runs matched the archived daily scores and tag counters. All 216 daily traces reconciled with the game counters and passed the harness’s snapshot checks. Seven shells were still in transit when their respective runs ended.

| Seed | Without | With | Without, tags off | With, tags off | With, lures off |
| --- | ---: | ---: | ---: | ---: | ---: |
| 75 | 7 | 3 | 26 | 13 | 12 |
| 3 | 9 | 3 | 19 | 23 | 8 |
| 99 | 6 | 5 | 12 | 20 | 9 |
| 212 | 15 | 5 | 20 | 17 | 7 |
| 47 | 8 | 13 | 19 | 22 | 6 |
| 801 | 11 | 8 | 13 | 15 | 8 |
| 141 | 8 | 7 | — | — | — |
| 142 | 7 | 15 | — | — | — |
| 143 | 12 | 9 | — | — | — |
| 144 | 4 | 7 | — | — | — |
| 145 | 8 | 9 | — | — | — |
| 146 | 7 | 8 | — | — | — |
| 147 | 9 | 5 | — | — | — |
| 148 | 8 | 9 | — | — | — |
| 149 | 9 | 9 | — | — | — |
| 150 | 6 | 9 | — | — | — |
| 151 | 8 | 10 | — | — | — |
| 152 | 7 | 6 | — | — | — |

The opt-in [trace](../tools/trace-raids.mjs) runs only in [the review harness](../tools/review-habitat.mjs). The [summary](../tools/summarize-raids.mjs) checks complete paired cycles, deliveries, tags, drops, unfinished carries and snapshot errors. Run these commands from the project root in a fresh PowerShell session. Each output file is one condition. Use these three tools against the earlier game code to reproduce the historical comparison. The current game includes the new tactics.

```powershell
New-Item -ItemType Directory -Force tmp/raids | Out-Null
function Invoke-CrabTrial($mode, $absent, $seeds, $path) {
    $env:CRAB_REVIEW = $mode
    $env:NO_MANTIS = $absent
    node --experimental-strip-types tools/review-habitat.mjs 4 15 @seeds > $path
    if ($LASTEXITCODE) { throw "Trial failed for $path" }
}
$original = 75,3,99,212,47,801
Invoke-CrabTrial full 1 $original tmp/raids/base.jsonl
Invoke-CrabTrial full 0 $original tmp/raids/pair.jsonl
Invoke-CrabTrial no-tags 1 $original tmp/raids/baseNoTags.jsonl
Invoke-CrabTrial no-tags 0 $original tmp/raids/pairNoTags.jsonl
Invoke-CrabTrial no-lure 0 $original tmp/raids/pairNoLure.jsonl
node tools/summarize-raids.mjs tmp/raids/base.jsonl tmp/raids/pair.jsonl tmp/raids/baseNoTags.jsonl tmp/raids/pairNoTags.jsonl tmp/raids/pairNoLure.jsonl

Invoke-CrabTrial full 1 (141..152) tmp/raids/newBase.jsonl
Invoke-CrabTrial full 0 (141..152) tmp/raids/newPair.jsonl
node tools/summarize-raids.mjs tmp/raids/newBase.jsonl tmp/raids/newPair.jsonl
Remove-Item Env:CRAB_REVIEW, Env:NO_MANTIS
```
