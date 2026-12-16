# Shell reviews, referee calls and the ultrawide slowdown

16 December 2026 · Baseline `5c95f6e` · [Previous review](quiet-fish-review.md)

## What viewers can see

Ambient now starts moving when Velour has a real appointment or Marshal takes the sideline. A routine shot can yield after two seconds. When both moments happen close together, the frame includes the sideline while staying low enough to see Velour. Long pans ease back to normal speed on approach. Other brief scenes, including Octa's pranks and Pumpkin's lunch, keep a protected opening. The radio still takes priority and the tour stays at 1×.

Both lines qualify for the quieter speech setting. Marshal can interrupt his own small talk to call a tag he actually saw. Neither fish gets extra opportunities.

| View and measure | Velour before | Velour after | Marshal before | Marshal after |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900, action | 0/8 | 5/8 | 4/16 | 9/16 |
| 1440 × 900, spoken line | 0/8 | 6/8 | 3/16 | 9/16 |
| 3440 × 1260, action | 3/8 | 7/8 | 6/16 | 9/16 |
| 3440 × 1260, spoken line | 3/8 | 7/8 | 6/16 | 10/16 |

The full simulation covers three dawn-to-dawn cycles per seed (75, 3, 99) at 15 Hz. I recorded camera inputs, positions, dialogue and events from the original simulation, then replayed both directors at the ultrawide aspect ratio. The baseline replay at 1440 × 900 reproduced the original 202/467 action count. I also ran the entire updated simulation at 1440 × 900.

An **action** counts after 0.6 continuous seconds of clear framing within two seconds of its event. A **spoken line** needs a full continuous second of clear framing while that specific line is active. The reply can arrive after the action window. Both tests project the fish, check for solid obstructions and exclude the same conservative HUD regions. These estimates cannot guarantee the final bubble fits amid other speakers or that a viewer notices it.

**Coverage and tradeoffs.** The number of recorded school actions stayed at 467. At 1440 × 900, 202 → 218 were clear, including 55 → 67 at recess and 67 → 71 at lunch. At 3440 × 1260 the replay improved from 260 → 266. In the full simulation, Pell went from 12/29 to 15/29 and Buttons from 5/9 to 7/9. Kite went from 5/5 to 3/5 and Topsy from 5/9 to 3/9. In a separate, simpler check of whether other events were in frame when they happened, coverage fell from 51/70 to 47/70. Ambient missed two more of Pumpkin's meals, one more wizard hat and one more shrimp immunity moment. It still caught all five of Octa's pranks. All sampled saves validated.

## What stalled

In one slow 3440 × 1260 Chromium trace, the first settled close-up of Ms. Marigold had 41 late intervals out of 120. Its p95 was 66.7 ms. The animation callback took up to 86 ms. The trace showed up to 2 ms for GPU command flushes and 5 ms for minor garbage collection. The busiest sampled CPU stack ran through Octa's arm solver and its nearest-surface checks. A smooth close-up in the same setup had zero late intervals. These command timings measure browser activity and exclude some GPU work.

A repeatable stress test reproduced the cost at the shrimp pipe. Thousands of triangles from small details can occupy a single contact cell. When a surface contributes over 128 faces in one cell, the solver now shares a tree of bounding boxes across cells and probe sizes. It can skip groups too far away to be the nearest contact while retaining face order at shared edges. The render resolution, number of arm segments and solver iterations are unchanged.

### Octa's model update, milliseconds

| Offset from shrimp pipe mouth | Median before | Median after | p95 before | p95 after |
| --- | ---: | ---: | ---: | ---: |
| Open water (0, 3, 0) | 2.12 | 2.07 | 3.43 | 2.62 |
| (0.20, 0.70, 0.68) | 48.73 | 4.53 | 127.85 | 10.34 |
| (0.44, 0.56, 0.44) | 46.50 | 3.90 | 58.37 | 6.92 |
| (0.33, 0.62, 0.65) | 63.75 | 5.33 | 98.04 | 7.68 |
| (0.42, 0.46, 0.52) | 107.73 | 7.90 | 126.22 | 9.18 |

The benchmark times the last 70 of 80 updates at each position. All 400 frames produced the same arm path fingerprint in both builds. A separate test compares 960 signed distances and normals with a linear scan of the original pipe triangles.

## Browser checks

Six fresh 3440 × 1260 Chromium preview runs at DPR 1 had **0 intervals over 24 ms** across 720 first close-up intervals. All six measured 16.7 ms median and 16.8 ms p95 there. Four runs used the new contact calculation and school framing. Two more used the final camera tuning that also protects brief scenes elsewhere. The 3304 × 1210 buffer still uses the original four-million-pixel budget. A separate 1440 × 900 run and a CPU-profiled ultrawide run also had zero late intervals in the first close-up.

Each run measured 120 frame intervals per view, starting 2.2 seconds into Ambient, then 2.1 seconds after selecting Ms. Marigold, then 2.1 seconds after entering close-up, then immediately again. All four sampled windows were clear of intervals over 24 ms in the six ultrawide runs. This test leaves out the view transitions and startup. Random routes can vary between browser runs.

A school route can still use more than one 60 Hz frame. The results address a repeatable source of stalls. They do not rule out unrelated hitches on other hardware or later in the day.

## Repeating the checks

- `node --experimental-strip-types tools/review-habitat.mjs 3 15 75 3 99` prints per-day records. Compare `school.rows` for action coverage and `school.replies` for the spoken lines.
- `node --experimental-strip-types tools/check-arm-contacts.mjs` gives the model timings and arm path SHA-256. Run the same script against both revisions for a comparison.
- Serve a guest production build on port 4194. Call `pace(page)` from [trace-closeup.mjs](../tools/trace-closeup.mjs) with a fresh Playwright page for each sample. Use `pace(page, undefined, true)` separately for Chromium CPU sampling. Close each test context afterwards.
