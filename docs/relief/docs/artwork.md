# Habitat artwork

Both textures were made with the built-in OpenAI image generation tool and copied into the project unchanged. The requested resolutions below describe the prompts. The saved pool texture is 1672 × 941 and the foliage texture is 1254 × 1254 with an alpha channel.

## [Pool](../public/pool.png)

```text
Use case: stylized-concept
Asset type: very detailed 3D environment projection texture. Create ONE 16:9 widescreen 3840x2160 landscape.
Primary request: An absolutely breathtaking photoreal cinematic split-level macro photograph of a meticulously aquascaped tropical freshwater paludarium, as seen straight on through its invisible front glass, immersively filling the entire frame. This is a close intimate miniature world, a jewel-like wild rainforest pool in cross section. View half underwater and half above at the exact same time. The continuous glistening horizontal WATERLINE across the entire width at 43 percent down from top, leaving 57 percent underwater. Perfectly level front elevation.
Above water: Dramatic asymmetry. High on the LEFT, a striking very natural little delicate white ribbon waterfall cascades over shelves of rugged charcoal slate covered in lush emerald moss, into the pool at the left third. Around it, artfully layered richly varied real jungle plants, hanging maidenhair ferns, tiny round creeping leaves, a few glossy large veined anthurium leaves, a small accent cluster of vivid coral red bromeliad flowers against wet green leaves. RIGHT bank sculptural weathered twisting branching brown driftwood and deep green tropical ferns leaning in from the right with fine hanging vines. The open middle recedes into luminous softly out-of-focus misty rainforest leaves and luminous chartreuse mossy rocks, warm sunbeams streaming diagonally from upper center-right through the humid canopy. Shadowed leafy corners at top. No sky.
Underwater: Gorgeous crystal clear turquoise water, luminous aquamarine at surface grading into deep peacock teal blue shadows. A large luminous open stretch of clear blue-green swimming space in the middle, shafts of sunlight descending diagonally into the gently hazy depths. On the left submerged charcoal angular boulders continue from waterfall, moss and lush bright green aquatic plants. On right an amazing intricate tangle of thick gnarled branching natural dark reddish driftwood roots from right bank arcs downward and left into the water, forming a little sheltered cave. Dense stands of aquatic broad and fine leaves along the sides, a few warm russet leaves. Undulating pale golden sand path and small scattered rounded river pebbles across the bottom, sunlit with delicate wavy water caustic highlights. Shadowed slate stones and low tiny creeping plants in bottom corners.
Style: award winning aquascaping photography with the tiniest touch of painterly AAA video game art direction, very distinct sculptural forms and subtle illustrative edge definition, incredible realistic organic microtexture, rich contrast, dappled golden sunlight and moody cool shadows, exquisite clarity and depth, peaceful.
Strictly NO animals whatsoever, no fish or insects, no humans. No tank edges, no room, no equipment, no lettering, no labels, no icons, no graphic elements, no borders. No mountains, no manmade elements. Show complete underwater and terrestrial biotope in one continuous image.
```

## [Foliage atlas](../public/foliage.png)

```text
Use case: photorealistic-natural
Asset type: an atlas of individual botanical specimens for use as high resolution game textures. Square 2048x2048 image. Transparent background.
Precisely 4 completely separate items, one centered inside each quadrant of an invisible 2 by 2 square grid with transparent space around each item. Each item is a single individual tropical plant LEAF or frond front on, pointing straight upwards vertically with its stem at the bottom center, its tip at top center, whole uncropped. Each is photographed flat parallel to the lens, like a herbarium flat lay. The lighting is soft even daylight transmitted through the rich luminous green leaves. Hyper realistic fine texture and veins.
TOP LEFT: A beautiful long tropical pinnate fern frond, tapering, lush medium green, intricate slender serrated pointed leaflets growing from its stem in opposite pairs, lighter lime green tip.
TOP RIGHT: A single stunning deep emerald green heart shaped anthurium leaf with beautiful light lime veining and tiny water droplets, subtly glossy, no white.
BOTTOM LEFT: A single bright yellow-green aquatic cryptocoryne lanceolate leaf, medium broad, wavy rippling edges, beautiful vein details and slightly translucent.
BOTTOM RIGHT: A single delicate upright stem of a creeping vine of many small rounded green alternating leaves, like creeping jenny.
An actual cutout on transparent background. No cast shadows, no text, no grid lines, no logos. No soil, no pot, no flowers, no roots. Do not overlap.
```

## Terrain geometry

[terrain.bin](../public/terrain.bin) stores relative depth measured locally with [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) using the ONNX model. The model is only needed to recalculate the geometry. The browser uses the sampled depths directly.

To reproduce it, install NumPy and ONNX Runtime in a local Python environment, make FFmpeg available, then run `python tools/measure.py path/to/model.onnx` from the project root. This regenerates the depth buffer from the pool artwork. New artwork would also require adjusting the waterline, waterfall ledges and plant anchors.
