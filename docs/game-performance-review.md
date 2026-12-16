# Habitat review after Pumpkin and the crickets

14 December 2026 · Local baseline `515034d`

## Ambient, highlights and follow rendering

15 December 2026 · Nine cycles at 30 Hz, seeds 75, 3 and 99

The review now projects the same live events through two 1440 × 900 cameras. The original tour and directed Ambient view both stay at 1×. The `framing` field counts subjects inside the frame at each event. Foliage and foreground objects can still obstruct a subject. The final poke and subsequent immunity award are separate beats in the same two stories.

| Moment | Original tour | Directed Ambient | Total |
| --- | ---: | ---: | ---: |
| Octa’s prank | 2 | 4 | 4 |
| Shell delivery | 8 | 14 | 20 |
| Gandalf puts on the hat | 2 | 14 | 15 |
| Pumpkin’s witnessed lunch | 5 | 8 | 9 |
| Pumpkin’s bluff | 6 | 6 | 10 |
| Shrimp’s final poke | 1 | 2 | 2 |
| Immunity awarded | 0 | 2 | 2 |
| **All moments** | **24** | **50** | **62** |

Vlad and Carmilla made ten deliveries each. Gus caught 29 flies and Gandalf caught 36. Two crickets disappeared in nine nights. The witness check still runs before a catch. All 1,296 sampled snapshots passed validation. The largest request was 13,350 bytes including its revision.

In local Chromium at 1440 × 900, the median number of triangles submitted for the extra follow pass dropped from 2.85 million to 0.92 million for Vlad and from 3.03 million to 0.92 million for Carmilla. The shrimp sample went from 3.09 million to zero with a clear view. Obstructed views use a cropped camera and keep the ink blend. Each sample covered 42 frames with the same random seed and control sequence. Moving residents can change the exact scene between runs.

Separate timing runs sampled 120 frames per view after 1.9 seconds to settle. At 1440 × 900 and 3440 × 1260, Ambient, Vlad, Carmilla, shrimp and shrimp close-up all measured 16.7 ms median and 16.8 ms p95. The geometry reduction saves work at the same observed refresh rate. A physical Mac remains untested.

## Follow-up after all five changes

The same seeds and step rates now produce more captures, shorter scoring droughts and fewer samples with Gus at maximum hunger. I would keep the new settings and watch the fly race. Gandalf still has an advantage.

| Across nine cycles at each rate | 15 Hz before | 15 Hz after | 30 Hz before | 30 Hz after |
| --- | ---: | ---: | ---: | ---: |
| Gus / Gandalf catches | 25 / 32 | 26 / 31 | 19 / 29 | 26 / 33 |
| Gus at ≥99.9% hunger | 27.7% | 10.3% | 43.8% | 16.1% |
| Vlad / Carmilla captures | 9 / 6 | 9 / 9 | 6 / 5 | 11 / 8 |
| Tags | 185 | 170 | 175 | 145 |
| Longest scoreless stretch | 1,441 s | 957 s | 1,590 s | 771 s |
| Above-water time, both crabs | 75.8% | 72.7% | 76.3% | 73.6% |
| Pumpkin meals with witnesses | 9 | 9 | 9 | 9 |
| Cricket losses | 2 | 2 | 1 | 2 |
| Largest sampled save request | 12,219 B | 12,779 B | 12,314 B | 13,047 B |

Gus now remembers visible feeding patches, favours reachable ambush positions at 55% hunger and can pivot in the water. He needs nine active minutes to get hungry from full and each fly restores 40 points. The hunger improvement reflects both access to flies and satiety. At 30 Hz his attempts rose from 20 to 32. Over the 12 complete calendar days across both rates, Gus won three fly races, Gandalf won five and four were ties. All three of Gus’s wins came at 15 Hz.

Each crab now combines aerial and underwater reports. Sightings expire individually. A triggered trap loses its marker even if an older report shows up. After two failures the raider weighs other crossings and approaches low. After four the raider also sprints. Close contact and traps still count. Delivery resets the tactic. An intermediate version scored evenly but went 1,971 seconds without a capture in one 30 Hz run. The final sprint reduced that worst gap to 771 seconds at the same rate.

Pumpkin resumes a saved hunt only during the same night. Tests cover a paused save, reopening after midnight, daylight and a later night. In the seeded runs all 2,592 sampled snapshots passed validation. The browser also recovered from an injected 503, saved on page exit, restored the paused state, and correctly rejected a stale guest tab with HTTP 409.

### Performance after the changes

In a 41.1-second untouched Habitat trace at 1440 × 900, every frame still called the arm solver. Filtering the cached triangles for short contact queries preserves the search order and full segment count. The timing comparison includes different ambient activity in each run.

| Measurement | Before | After |
| --- | ---: | ---: |
| Octa arm contacts, mean CPU per frame | 3.07 ms | 1.77 ms |
| Octa model including contacts, mean CPU per frame | 3.89 ms | 2.55 ms |
| Entire frame callback, median / p95 | 9.4 / 15.0 ms | 8.4 / 11.2 ms |
| Guest saves and approximate request body volume | 28 / 243 kB | 4 / 35 kB |

The new save interval is 12 seconds for routine activity. Player actions and milestones can trigger an earlier save. These are local results and do not predict production database latency.

In a second trace, the main and reflected camera views both missed Octa throughout the Pumpkin, Cricket and Snail samples. Each skipped the arm solver on every sampled frame. Her model cost about 0.03 ms per frame in Cricket view, down from 2.41 ms. In Vlad’s moving view only 55 of 121 frames qualified. The Aquarium and Habitat samples kept full updates throughout. A settled pause still produced zero draw calls.

The culling check uses the arm mesh’s 3.6-unit bounding sphere and the same mirrored camera matrix that draws the water. Reaching, carrying, digging, waving and handling a jar keep the necessary motion live. The reef and car render independently. Automated checks include reflection-only visibility, re-entry, the waterfall, jar handling and carrying a shell.

### Production browser check

I repeated the static production preview in Chromium with the same camera order and sampling windows. Both sizes measured a median frame interval of 16.7 ms and a 95th percentile of 16.8 ms in each sampled view. The 3440 × 1260 sequence visited Pumpkin and Cricket twice. Neither visit reproduced the earlier cluster of slow frames. One 50.2 ms interval occurred on the final return to Habitat. Since the original slowdown was intermittent, these samples cannot establish that it is gone. A physical Mac remains untested.

I also repeated the 34-second weather front in the development build. All eight views at both sizes measured 16.7 ms median and 16.8 ms at the 95th percentile, including the opening Habitat view. There were isolated opening frames around 67 ms. During the camera switches the API accepted six saves at 1440 × 900 and five at 3440 × 1260, compared with 23 each before.

The full suite passed all 138 tests. The production build passed as well.

---

The following findings describe the original build before these changes. Source links point to the corresponding areas in the current checkout.

## Original review and recommendations

### 1. Keep each hunt in its own night

I saved a controlled pounce at 23:54 on day 1 and restored it 640 real seconds later in cycle mode. At 21:14 on day 2, Pumpkin took the old target in the isolated garden fixture. At 22:43 Pumpkin started a second outing that same night. I saw one loss and two opportunities.

[The clock](../src/world/clock.ts#L113) advances across absences. [The garden](../src/world/nightGarden.ts#L196) restores the target, mode and time spent pouncing. The [current hunt](../src/world/nightGarden.ts#L351) only checks darkness and the remaining budget. The night identifier is checked at home.

Compute the night identifier before advancing a hunt. Retire an expired outing without taking a cricket. Resume normally when the player reopens within the same night, including across midnight. Extend the [last-second witness fixture](../tests/night.test.mjs) with saves reopened before dawn, in daylight, on a later night and while paused. Preserve the full intervening day before a replacement arrives.

### 2. Help Gus find a good seat

At 30 simulation steps per second, Gus caught **19 flies in 20 attempts**. Gandalf caught **29 in 62**. Gandalf won all six complete midnight-to-midnight competitions at that step rate. The competition count excludes the first partial day of each seed.

[Gus gains 150 hunger points per cycle](../src/world/bullfrog.ts#L27) and [a fly removes 32](../src/world/bullfrog.ts#L510). He needs about 4.7 flies per day to keep up. He averaged 2.1 at 30 Hz and 2.8 at 15 Hz. [His next rest spot](../src/world/bullfrog.ts#L317) depends on navigation and chance even at maximum hunger. Gandalf already looks for productive hunting spots.

Keep Gus a sit-and-wait hunter. Above 70% hunger, let him favour a reachable bank or floating spot where he has recently seen flies, and face the approach. Preserve his dive response and the [clear shot requirement](../src/world/bullfrog.ts#L422). Retest attempts, time at maximum hunger and daily winners. If better positioning still leaves him hungry, adjust satiety independently of scores.

### 3. Spend less time on Octa’s arms when nobody can see them

In a 41-second Habitat trace, [arm contacts](../src/world/armContacts.ts#L128) averaged **3.07 ms per frame** out of 3.89 ms for Octa’s model. Separating adjacent arms took 0.93 ms of that. The garden simulation and its character animation together averaged 0.11 ms. In a separate 33-second trace with a simulation also running, contacts averaged 4.56 ms. These are instrumented CPU timings. Neither trace measured GPU execution time.

[The frame loop](../src/main.ts#L387) updates the model in every active view. A cricket close-up still spent 2.41 ms per frame on Octa’s model. Start with a conservative visibility test for all eight arms and the reflection camera. Reuse the pose when fully out of view, solve again on re-entry, and keep behaviour, shell carrying, jar handling, picking and interactions accurate. Check the [arm tip used by the wardrobe](../src/world/fashionModel.ts#L286) and the [shared model group](../src/world/octopusModel.ts#L180) containing the car and mussels. Hiding that entire group would hide scenery too.

For visible arms, measure the triangle searches in [ContactField](../src/world/contactField.ts#L45) before changing their precision. Retest the waterfall, a jar and a carried shell at maximum zoom. Keep the artwork and overall resolution.

### 4. Batch routine saves

Two untouched local guest sessions submitted **21 saves in 33.3 seconds** and **28 in 41.1 seconds**, all successful. That is roughly 40 full writes per minute per active habitat if sustained. The camera and settings stayed fixed. Fashion, dragonflies and shrimp frequently changed [the save signature](../src/persistence.ts#L42). The [1.5-second poll](../src/persistence.ts#L89) nearly always found work. [The API](../server/database.mjs#L101) replaces the entire state and increments the revision.

Try a 10–15 second checkpoint for routine meter and scouting changes. Keep prompt saves for player actions, captures, disappearances, deals and day rollover. Flush pending changes on exit. Retest two-tab conflicts, offline retries and reloads. The goal is fewer revisions with a bounded recovery gap. The measurements used local PGlite. Production PostgreSQL latency and cost remain unmeasured.

### 5. Make the shell race easier to follow

Vlad beat Carmilla 6–5 across the 30 Hz runs. There were **175 tags and 11 captures**. Dragonflies delivered 64 tags and shrimp 46. The longest observed stretch without a capture was about **26½ minutes**, over two habitat days. The guards are effective. Keep the rivalry and give a stalled raider a reason to change tactics.

A separate reproducible issue affects the map. Deliver a shrimp report with a trap and sentry, then a dragonfly report with only an aerial sighting. [The second report replaces the first](../src/world/shellGame.ts#L355). The [map](../src/crabView.ts#L49) loses the sentry and trap even though the crab still remembers the trap edge. The underwater avoidance decision also loses the sentry. Keep the last observation per subject, expire stale sightings and clear disarmed traps. After repeated failed crossings, let a crab use that information to plan a different route. Track capture gaps and win share before changing guard strength.

## What held up

Pumpkin had a witness for all 18 daytime meals. There were three cricket losses in 18 nights across the two step rates. The mystery is still rare. The crabs spent roughly three quarters of their time above water. I would keep those behaviours.

| Metric | 15 Hz | 30 Hz |
| --- | ---: | ---: |
| Dawn-to-dawn cycles | 9 | 9 |
| Gus / Gandalf catches | 25 / 32 | 19 / 29 |
| Gus at ≥99.9% hunger | 27.7% | 43.8% |
| Gandalf at ≥99.9% hunger | 0% | 0% |
| Vlad / Carmilla captures | 9 / 6 | 6 / 5 |
| Longest observed gap between scores or from start | 1,441 s | 1,590 s |
| Pumpkin meals with witnesses | 9 | 9 |
| Cricket losses | 2 | 1 |
| Largest sampled save request | 12,219 bytes | 12,314 bytes |

All 2,592 sampled states passed the client snapshot schema. The largest sample used about half the [24 KiB request limit](../server/app.mjs#L73). Save frequency is the nearer concern.

## Browser checks

Chromium, Windows, GeForce RTX 2080 Ti. These were browser viewport sizes on one computer. A physical 13-inch Mac remains untested.

I ran the local production bundle from a temporary Vite preview with fresh guest storage and no developer timing hooks inside the game. I sampled consecutive animation frame timestamps for 7.1 seconds in Habitat and 4.9 seconds each in Pumpkin, Cricket, Aquarium and Habitat, including camera travel. The repeat added another Pumpkin, Cricket and Habitat pass.

| Viewport | Median across views | Pumpkin p95 | Cricket p95 | Habitat and Aquarium p95 |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 16.7 ms | 16.8 ms | 16.8 ms | 16.8 ms |
| 3440 × 1260 | 16.7 ms | 66.8 ms | 33.2 ms | 16.8 ms |
| 3440 × 1260 repeat, both visits | 16.7 ms | 16.8 ms | 16.8 ms | 16.8 ms |

The first ultrawide pass had 40 frames longer than 33.5 ms while following Pumpkin and five while following a cricket. The worst was 100.1 ms. Neither repeat visit reproduced the stall. The production sample includes no CPU or GPU breakdown for that event. The next useful performance test is a rolling slow-frame trace that records camera, Octa’s activity, contact time, reflection and shadow passes, and browser long tasks alongside each frame.

In the development build I fixed the light to Day, started the clock at 20:30, and compressed mist, rain and clearing into a 34-second front. I visited Habitat, Ambient, Pumpkin, Cricket, Dragonfly, Aquarium, Vlad and Snail for 4.3 seconds each. Both sizes had a 16.7 ms median in every view. The opening Habitat view had a 33.3 ms 95th percentile at both sizes. All subsequent views measured 16.8 ms. Drawing buffers were 1944 × 1215 and 3304 × 1210. No browser errors appeared in those runs.

A separate trace counted Three.js submissions across all passes at 1440 × 900. Scene composition and camera position affect these samples.

| View | Median draw calls per frame | Median triangles submitted |
| --- | ---: | ---: |
| Habitat | 686 | 4.99 million |
| Ambient | 679 | 4.94 million |
| Aquarium | 441 | 2.70 million |
| Pumpkin | 144 | 2.80 million |
| Cricket | 130 | 2.21 million |
| Vlad | 172 | 2.12 million |
| Snail | 42 | 0.85 million |
| Settled pause | 0 | 0 |

Reflections accounted for about 1.90 million triangles in Habitat. In the cricket close-up the [cutaway pass](../src/world/ink.ts#L288) submitted the same 0.81 million triangles as the main view. Scissoring already limits pixels. Submitted geometry alone does not establish a GPU bottleneck. Compare smaller reflection targets and tighter cutaway culling on a laptop if slow frames persist after the CPU work.

## Repeat the simulation

From the repository root, run the following commands separately. Each prints one JSON record per dawn-to-dawn cycle and exits unsuccessfully if a sampled snapshot fails validation.

```sh
node --experimental-strip-types tools/review-habitat.mjs 3 15 75 3 99
node --experimental-strip-types tools/review-habitat.mjs 3 30 75 3 99
```

The [diagnostic](../tools/review-habitat.mjs) uses the resident test world and real behaviour classes, with no user input or graphics. Each seed starts at 06:00 and runs for three consecutive 720-second cycles. The fixture shares a fixed initial fly population and uses a smaller scenery range than the renderer. The two rates reuse the same seeds. Outcomes can diverge with step size. Use these results to tune behaviour. The paired runs are correlated, and live win rates may differ.

Event counters are differenced each cycle. Positions, hunger and score gaps are sampled every second, and saves every five seconds. `lastScore` contains the journal's latest midnight result for Gus and Gandalf. `v` and `c` are Vlad and Carmilla captures, `tv` and `tc` their tags, and `sv` and `sc` triggered traps. `airTags` and `waterTags` are included in total tags. Speech counts cover the world before camera filtering.
