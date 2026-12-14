# Habitat review · 14 December 2026

## Where the residents spend their time

| Residents | Time near the centre before | After |
| --- | ---: | ---: |
| Snails | 58% | 14% |
| Hermit crabs | 68% | 33% |
| Wild shrimp | 84% | 31% |

These are approximate shares of sampled resident positions within 12 units of the centre on either side, across three simulated days. Each run used a different seed (75, 3, 99), a 0.1 second step, a minute of settling time and one sample per second for the remaining 11 minutes. The test used the resident simulation with a stationary stand-in for Gandalf.

Snails can follow the seabed out to ±54, with algae on both sides. They spent about 58% of their time beyond ±28. Every hermit still ate at least three times in each run. Scouts and guards continue to use the crossing. Octa still returns to her den, so the centre remains busy at night.

## Rendering

| Camera | Before | After | Approximate reduction |
| --- | ---: | ---: | ---: |
| Habitat | 7.12 M | 4.63 M | 35% |
| Aquarium | 5.64 M | 2.38 M | 58% |
| Snail close-up | 6.35 M | 0.74 M | 88% |

Values are approximate median triangles submitted per frame, across all passes. The measurements counted WebGL draw elements and vertices including instances, divided by three. The test used Chromium on a GeForce RTX 2080 Ti at 1440 × 900 with a 1944 × 1215 drawing buffer and fixed Day lighting. Each sample ran for about 3.5 seconds after the camera settled. Movement, weather, bubbles and the resident in view can vary.

Smaller groups of scenery let the renderer skip more hidden triangles. The trade-off was about 600 draw calls per frame in Habitat, up from about 525. The median frame interval was 16.7 ms before and after. Two Aquarium samples had long frames, with 95th percentiles of 33 and 67 ms. Three repeats measured 16.8 ms. The earlier build also showed intermittent stalls. A settled pause produced zero draw calls.

## Follow-up with the dragonfly crews

The new settings separate wildlife and waterfall levels and offer quieter speech bubbles. Two outer-bank flower patches and two submerged gardens give residents more places to meet.

I tested a 31-second mist, rain and clearing sequence in Chromium at each viewport size. The test fixed the lighting to Day, scheduled one short weather front and switched cameras every 5.15 seconds through Habitat, Ambient, Dragonfly, Aquarium, Vlad and Snail. The canvas filled both viewports throughout the sequence. The drawing buffers measured 1944 × 1215 and 3304 × 1210 respectively.

| Viewport | Median frame interval in all six views | Range of 95th percentiles by view |
| --- | ---: | ---: |
| 1440 × 900, first run | 16.7 ms | 16.8–83.4 ms |
| 1440 × 900, repeat | 16.7 ms | 16.8–16.9 ms |
| 3440 × 1260 | 16.7 ms | 16.8 ms |

The first run had slow frames during Ambient and Dragonfly views. They did not recur in either later run. This check used browser viewport sizes on one machine. A session on a physical 13-inch Mac would still be useful before changing graphics defaults.

## Original recommendations

1. Record a longer session on a 13-inch Mac and an ultrawide display. Include an entire weather cycle, visiting the outer banks and switching cameras. Check whether slow frames coincide with shadow updates, simulation work or GPU load before changing defaults. A lower reflection resolution is worth testing on slower GPUs.
2. Offer a **Quieter bubbles** option. Keep player responses, deals and competition milestones visible, with fewer incidental conversations in the wide view. Let close-ups keep the banter.
3. Give waterfall and wildlife separate volume controls. The new stereo leaf gusts, distant calls and underwater pops already share the master mute and pause controls. A separate balance would help listeners on laptop speakers.
4. If the outer banks still feel quiet, try one more sheltered meeting spot on each side. The hermits can gather opinions there without bringing back snail votes or pulling every resident toward the pipe.
